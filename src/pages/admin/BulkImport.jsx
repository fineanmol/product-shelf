// src/pages/admin/BulkImport.jsx
import React, { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getAuth } from "firebase/auth";
import {
  autoMapColumns,
  applyMapping,
  validateRow,
  buildRowPayload,
  DEFAULT_VALUES,
  detectDuplicates,
} from "../../utils/bulkImportUtils";
import FileUploadStep from "../../components/admin/bulk-import/FileUploadStep";
import ColumnMapperStep from "../../components/admin/bulk-import/ColumnMapperStep";
import ValidationStep from "../../components/admin/bulk-import/ValidationStep";
import PreviewTableStep from "../../components/admin/bulk-import/PreviewTableStep";
import UploadProgressStep from "../../components/admin/bulk-import/UploadProgressStep";
import { showToast } from "../../utils/showToast";
import { FaArrowLeft, FaFileUpload } from "react-icons/fa";
import { getCurrentUserRole } from "../../utils/permissions";
import { getAllProducts, getOwnedProducts, createProduct } from "../../services/productsService";

const STEPS = ["Upload", "Map Columns", "Validate", "Preview", "Upload"];

// Validates rows in place (sets _status) and groups them for the Validate
// step. Rows the user skipped keep their "skipped" status.
const classifyRows = (rows, defaults) => {
  const valid = [], warnings = [], errors = [];
  rows.forEach((row) => {
    if (row._status === "skipped") return;
    const result = validateRow(row, defaults);
    const entry = { row, rowIndex: row._rowIndex };
    if (result.errors.length > 0) {
      row._status = "error";
      errors.push({ ...entry, issues: result.errors });
      if (result.warnings.length > 0) warnings.push({ ...entry, issues: result.warnings });
    } else if (result.warnings.length > 0) {
      row._status = "warning";
      warnings.push({ ...entry, issues: result.warnings });
    } else {
      row._status = "valid";
      valid.push({ ...entry, issues: [] });
    }
  });
  return { valid, warnings, errors };
};

// Rows that still fail validation are never uploaded: a default can't repair
// a bad value (e.g. price "-5" would otherwise be stored as 5).
const isUploadable = (row, skippedRows) =>
  !skippedRows.has(row._rowIndex) && row._status !== "skipped" && row._status !== "error";

export default function BulkImport() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);

  // Existing products for duplicate detection
  const [existingProducts, setExistingProducts] = useState([]);

  // Step 1: parsed file data
  const [parsedData, setParsedData] = useState(null);

  // Step 2: column mapping  { fieldKey: columnHeader }
  const [mapping, setMapping] = useState({});

  // Step 3: processed rows + custom defaults + skipped fields
  const [processedRows, setProcessedRows] = useState([]);
  const [customDefaults, setCustomDefaults] = useState({});
  const [skippedFields, setSkippedFields] = useState(new Set());
  const [validationResults, setValidationResults] = useState({
    valid: [], warnings: [], errors: [],
  });

  // Step 4: per-row skips
  const [skippedRows, setSkippedRows] = useState(new Set());

  // Step 5: upload state
  const [uploadResults, setUploadResults] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [retrying, setRetrying] = useState(false);

  // ── Fetch existing products for duplicate detection ──────────────────────────
  useEffect(() => {
    const fetchExisting = async () => {
      try {
        const roleData = await getCurrentUserRole();

        if (roleData.isSuperAdmin) {
          const list = await getAllProducts();
          setExistingProducts(list);
          return;
        }

        // Non-superadmins only ever fetch their own products, via the owner index
        // (products/.read is public, but a plain fetch-then-filter would still
        // download every seller's inventory to the browser before discarding it).
        const ownedProducts = await getOwnedProducts(roleData.user?.uid);
        setExistingProducts(ownedProducts);
      } catch (_) {
        // Non-critical — duplicate detection will just not work if this fails
      }
    };
    fetchExisting();
  }, []);

  // ── Step 1 → 2 ──────────────────────────────────────────────────────────────
  const handleParsed = (data) => {
    if (!data) { setParsedData(null); return; }
    setParsedData(data);
    setMapping(autoMapColumns(data.headers));
  };

  const goToMapper = () => {
    if (!parsedData) { showToast("Please upload a file first."); return; }
    setStep(1);
  };

  // ── Step 2 → 3 ──────────────────────────────────────────────────────────────
  const handleMappingChange = (fieldKey, columnHeader) => {
    setMapping((prev) => ({ ...prev, [fieldKey]: columnHeader }));
  };

  const goToValidation = () => {
    const rows = applyMapping(parsedData.rows, mapping);
    const { valid, warnings, errors } = classifyRows(rows, { ...DEFAULT_VALUES, ...customDefaults });

    setProcessedRows(rows);
    setValidationResults({ valid, warnings, errors });
    setStep(2);
  };

  // ── Step 3 helpers ───────────────────────────────────────────────────────────
  const handleDefaultChange = (fieldKey, value) => {
    setCustomDefaults((prev) => ({ ...prev, [fieldKey]: value }));
    setProcessedRows((prev) => {
      // Re-run the full validation with the new default. Keeping each row's
      // real issues matters: goToPreview uses them to block rows that a
      // default can't fix (e.g. a negative price).
      const updated = prev.map((row) => ({ ...row }));
      const { valid, warnings, errors } = classifyRows(
        updated,
        { ...DEFAULT_VALUES, ...customDefaults, [fieldKey]: value }
      );
      setValidationResults({ valid, warnings, errors });
      return updated;
    });
  };

  const handleSkipField = (fieldKey) => {
    setSkippedFields((prev) => { const n = new Set(prev); n.add(fieldKey); return n; });
    setProcessedRows((prev) =>
      prev.map((row) => {
        const result = validateRow(row, { ...DEFAULT_VALUES, ...customDefaults });
        const hasThisError = result.errors.some((e) => e.field === fieldKey);
        if (hasThisError) return { ...row, _status: "skipped" };
        return row;
      })
    );
  };

  const goToPreview = () => {
    const unresolvedErrors = validationResults.errors.filter((e) =>
      e.issues.some((i) => {
        const hasDefault = customDefaults[i.field] !== undefined && customDefaults[i.field] !== "";
        return !hasDefault && !skippedFields.has(i.field);
      })
    );
    if (unresolvedErrors.length > 0) {
      showToast("⚠️ Please set defaults or skip all rows with errors first.");
      return;
    }
    // Run duplicate detection when entering preview
    const withDuplicates = detectDuplicates(processedRows, existingProducts);
    setProcessedRows(withDuplicates);

    // Auto-add duplicates to the skipped set
    const dupIndexes = withDuplicates
      .filter((r) => r._isDuplicate)
      .map((r) => r._rowIndex);
    if (dupIndexes.length > 0) {
      setSkippedRows((prev) => {
        const next = new Set(prev);
        dupIndexes.forEach((i) => next.add(i));
        return next;
      });
      showToast(`⚠️ ${dupIndexes.length} duplicate${dupIndexes.length !== 1 ? "s" : ""} detected and pre-skipped. You can un-skip them in the preview.`);
    }
    setStep(3);
  };

  // ── Step 4 helpers ───────────────────────────────────────────────────────────
  const handleToggleSkip = (rowIndex) => {
    setSkippedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const handleSkipAllDuplicates = () => {
    const dupIndexes = processedRows
      .filter((r) => r._isDuplicate)
      .map((r) => r._rowIndex);
    setSkippedRows((prev) => {
      const next = new Set(prev);
      dupIndexes.forEach((i) => next.add(i));
      return next;
    });
  };

  const handleRestoreAllDuplicates = () => {
    const dupIndexes = processedRows
      .filter((r) => r._isDuplicate)
      .map((r) => r._rowIndex);
    setSkippedRows((prev) => {
      const next = new Set(prev);
      dupIndexes.forEach((i) => next.delete(i));
      return next;
    });
  };

  // ── Step 5: Upload ───────────────────────────────────────────────────────────
  // Shared batching/upload core (BATCH=10, Promise.allSettled per batch) used by
  // both the initial upload and the "Retry Failed Rows" action, so the two never
  // drift out of sync. Reports incremental progress via onProgress and returns
  // the final results array; does not touch step/uploading state itself.
  const runUploadBatches = useCallback(
    async (rowsToUpload, { onProgress } = {}) => {
      const auth = getAuth();
      const user = auth.currentUser;

      const BATCH = 10;
      const results = [];

      for (let i = 0; i < rowsToUpload.length; i += BATCH) {
        const batch = rowsToUpload.slice(i, i + BATCH);
        const batchResults = await Promise.allSettled(
          batch.map(async (row) => {
            const payload = buildRowPayload(row, user, customDefaults);
            await createProduct(payload, user?.uid);
            return { status: "success", row, rowIndex: row._rowIndex };
          })
        );

        batchResults.forEach((res, idx) => {
          if (res.status === "fulfilled") {
            results.push(res.value);
          } else {
            results.push({
              status: "error",
              row: batch[idx],
              rowIndex: batch[idx]._rowIndex,
              error: res.reason?.message || "Unknown error",
            });
          }
        });

        onProgress?.([...results]);
        await new Promise((r) => setTimeout(r, 200));
      }

      return results;
    },
    [customDefaults]
  );

  const handleUpload = useCallback(async () => {
    const toUpload = processedRows.filter(
      (row) => isUploadable(row, skippedRows)
    );

    if (toUpload.length === 0) {
      showToast("No rows selected for upload.");
      return;
    }

    setUploading(true);
    setUploadResults([]);
    setStep(4);

    const results = await runUploadBatches(toUpload, {
      onProgress: setUploadResults,
    });

    setUploading(false);
    const successCount = results.filter((r) => r.status === "success").length;
    showToast(`✅ ${successCount} product${successCount !== 1 ? "s" : ""} imported!`);
  }, [processedRows, skippedRows, runUploadBatches]);

  // ── Retry only the currently-failed rows, without leaving step 5 ────────────
  const handleRetryFailed = useCallback(async () => {
    if (retrying || uploading) return; // guard against double-click / overlap with initial upload

    const failedEntries = uploadResults.filter((r) => r.status === "error");
    if (failedEntries.length === 0) return;

    const rowsToRetry = failedEntries.map((r) => r.row);
    const retryRowIndexes = new Set(rowsToRetry.map((r) => r._rowIndex));

    setRetrying(true);

    const retryResults = await runUploadBatches(rowsToRetry, {
      onProgress: (partial) => {
        // Merge in-flight retry results into uploadResults as they land, so the
        // progress list/summary cards reflect retry progress live. Rows not yet
        // retried in this pass keep their previous (failed) result.
        setUploadResults((prev) => {
          const byIndex = new Map(partial.map((r) => [r.rowIndex, r]));
          return prev.map((r) =>
            retryRowIndexes.has(r.rowIndex) && byIndex.has(r.rowIndex)
              ? byIndex.get(r.rowIndex)
              : r
          );
        });
      },
    });

    setRetrying(false);

    const retrySuccessCount = retryResults.filter((r) => r.status === "success").length;
    const retryFailCount = retryResults.length - retrySuccessCount;
    if (retrySuccessCount > 0) {
      showToast(
        `✅ ${retrySuccessCount} row${retrySuccessCount !== 1 ? "s" : ""} imported on retry${
          retryFailCount > 0 ? `, ${retryFailCount} still failing.` : "!"
        }`
      );
    } else {
      showToast(`⚠️ Retry failed — ${retryFailCount} row${retryFailCount !== 1 ? "s" : ""} still failing.`);
    }
  }, [uploadResults, runUploadBatches, retrying, uploading]);

  const uploadableCount = processedRows.filter(
    (r) => isUploadable(r, skippedRows)
  ).length;
  const duplicateCount = processedRows.filter((r) => r._isDuplicate).length;

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-stone-50">
      <div className="max-w-4xl mx-auto p-6 space-y-6">

        {/* Page header */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/admin/products")}
            className="p-2 rounded-lg hover:bg-stone-100 text-stone-500 hover:text-brand-navy transition-colors"
          >
            <FaArrowLeft />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <FaFileUpload className="text-brand-sky" />
              <h1 className="text-2xl font-bold text-brand-navy">Bulk Import Products</h1>
            </div>
            <p className="text-sm text-stone-500 mt-0.5">
              Import up to 200 products at once from an Excel or CSV file
            </p>
          </div>
        </div>

        {/* Step progress bar */}
        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <div className="flex items-center">
            {STEPS.map((label, i) => (
              <React.Fragment key={i}>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                    i < step ? "bg-brand-mint text-white"
                    : i === step ? "bg-brand-sky text-white"
                    : "bg-stone-100 text-stone-400"
                  }`}>
                    {i < step ? "✓" : i + 1}
                  </div>
                  <span className={`text-xs font-medium hidden sm:block ${
                    i === step ? "text-brand-navy" : i < step ? "text-brand-mint" : "text-stone-400"
                  }`}>
                    {label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-2 transition-colors ${i < step ? "bg-brand-mint" : "bg-stone-100"}`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Step content */}
        <div className="bg-white rounded-xl border border-stone-200 p-6 shadow-sm">
          {step === 0 && <FileUploadStep onParsed={handleParsed} />}
          {step === 1 && (
            <ColumnMapperStep
              headers={parsedData?.headers || []}
              mapping={mapping}
              onChange={handleMappingChange}
              sampleRow={parsedData?.rows?.[0] || {}}
            />
          )}
          {step === 2 && (
            <ValidationStep
              validationResults={validationResults}
              customDefaults={customDefaults}
              onDefaultChange={handleDefaultChange}
              onSkipField={handleSkipField}
            />
          )}
          {step === 3 && (
            <PreviewTableStep
              rows={processedRows}
              skippedRows={skippedRows}
              onToggleSkip={handleToggleSkip}
              duplicateCount={duplicateCount}
              onSkipAllDuplicates={handleSkipAllDuplicates}
              onRestoreAllDuplicates={handleRestoreAllDuplicates}
            />
          )}
          {step === 4 && (
            <UploadProgressStep
              rows={processedRows.filter(
                (r) => isUploadable(r, skippedRows)
              )}
              results={uploadResults}
              uploading={uploading}
              retrying={retrying}
              onRetryFailed={handleRetryFailed}
              onGoToProducts={() => navigate("/admin/products")}
            />
          )}
        </div>

        {/* Navigation buttons */}
        {step < 4 && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="px-5 py-2.5 border border-stone-200 text-stone-700 rounded-lg hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-sm font-medium"
            >
              ← Back
            </button>

            {step === 0 && (
              <button onClick={goToMapper} disabled={!parsedData}
                className="px-6 py-2.5 bg-brand-sky hover:bg-brand-navy text-white font-semibold rounded-lg transition-colors disabled:bg-stone-300 disabled:cursor-not-allowed text-sm">
                Next: Map Columns →
              </button>
            )}
            {step === 1 && (
              <button onClick={goToValidation}
                className="px-6 py-2.5 bg-brand-sky hover:bg-brand-navy text-white font-semibold rounded-lg transition-colors text-sm">
                Next: Validate →
              </button>
            )}
            {step === 2 && (
              <button onClick={goToPreview}
                className="px-6 py-2.5 bg-brand-sky hover:bg-brand-navy text-white font-semibold rounded-lg transition-colors text-sm">
                Next: Preview →
              </button>
            )}
            {step === 3 && (
              <button onClick={handleUpload} disabled={uploadableCount === 0}
                className="px-6 py-2.5 bg-brand-mint hover:bg-brand-mint text-white font-semibold rounded-lg transition-colors disabled:bg-stone-300 disabled:cursor-not-allowed text-sm">
                Upload {uploadableCount} Product{uploadableCount !== 1 ? "s" : ""} →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
