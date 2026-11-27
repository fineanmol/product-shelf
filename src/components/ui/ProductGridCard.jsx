import React, { useState } from 'react';
import { FaEdit, FaTrash, FaEye, FaEyeSlash, FaHeart, FaExternalLinkAlt, FaCheck, FaCopy } from 'react-icons/fa';
import { isProductSold } from '../../utils/soldState';
import { sourceLabel } from '../../utils/utils';

const PLACEHOLDER = '/placeholder.png';

const formatPrice = (price, currency = 'EUR') => {
  const symbols = { EUR: '€', USD: '$', GBP: '£', INR: '₹' };
  return `${symbols[currency] || '€'}${price}`;
};

const formatDate = (timestamp) => {
  if (!timestamp) return 'Unknown';
  return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// Hidden wins over status, and sold covers the legacy sold_out flag.
const statusPill = (product) => {
  if (product.visible === false) return { label: 'Hidden', className: 'bg-stone-100 text-stone-700' };
  if (isProductSold(product)) return { label: 'Sold Out', className: 'bg-brand-navy text-white' };
  if (product.status === 'reserved') return { label: 'Reserved', className: 'bg-brand-sunshine text-stone-900' };
  return { label: 'Available', className: 'bg-brand-success-tint text-brand-mint-text' };
};

const iconBtn =
  'flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-50';

const ProductGridCard = ({
  product,
  onEdit,
  onDelete,
  onToggleVisibility,
  onToggleStatus,
  onDuplicate,
  canEdit = true,
  isSuperAdmin = false,
  onAssignUser = null,
  // Bulk selection
  selected = false,
  onSelect = null,
}) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const hasUrl = product.url && /^https?:\/\//i.test(product.url);
  const selectable = typeof onSelect === 'function';
  const sold = isProductSold(product);
  const status = statusPill(product);
  const isVisible = product.visible !== false;

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl bg-white text-left transition-shadow hover:shadow-soft-md ${
        selected ? 'ring-2 ring-brand-sky' : 'border border-stone-200'
      }`}
      data-testid="product-grid-card"
    >
      {/* Image */}
      <div className="relative aspect-[4/3] bg-stone-100">
        {!imageLoaded && <div className="absolute inset-0 skeleton" />}
        <img
          src={product.image || PLACEHOLDER}
          alt={product.title}
          loading="lazy"
          className={`h-full w-full object-cover transition-opacity duration-300 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setImageLoaded(true)}
          onError={(e) => {
            e.target.src = PLACEHOLDER;
            setImageLoaded(true);
          }}
        />

        {selectable && (
          <button
            type="button"
            aria-label="Select product"
            aria-pressed={selected}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(product.id);
            }}
            className="absolute left-1.5 top-1.5 z-10 flex h-11 w-11 items-center justify-center"
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-md border-2 transition-colors ${
                selected ? 'border-brand-sky bg-brand-sky text-white' : 'border-stone-300 bg-white/90'
              }`}
            >
              {selected && <FaCheck className="text-[10px]" />}
            </span>
          </button>
        )}

        <span
          className={`absolute top-3 rounded px-2 py-1 text-[11px] font-extrabold uppercase tracking-wider ${status.className} ${
            selectable ? 'left-12' : 'left-3'
          }`}
        >
          {status.label}
        </span>

        {product.interestCount > 0 && (
          <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs font-extrabold text-brand-danger">
            <FaHeart className="text-[10px]" aria-hidden="true" />
            {product.interestCount}
          </span>
        )}
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-stone-900" title={product.title}>
          {product.title}
        </h3>
        <p className="line-clamp-1 text-sm text-stone-600">{product.description || 'No description available'}</p>

        <p className="flex items-baseline gap-2">
          <span className="text-lg font-extrabold text-stone-900">{formatPrice(product.price, product.currency)}</span>
          {product.original_price && product.original_price > product.price && (
            <span className="text-sm text-stone-500 line-through">
              {formatPrice(product.original_price, product.currency)}
            </span>
          )}
        </p>

        <p className="text-xs text-stone-600">
          Added {formatDate(product.timestamp)}
          {product.source && (
            <>
              {' · '}
              <span className="rounded bg-stone-100 px-1.5 py-0.5 text-stone-800">{sourceLabel(product.source)}</span>
            </>
          )}
        </p>

        {isSuperAdmin && (
          <p className="flex items-center justify-between gap-2 text-xs text-stone-600">
            <span className="truncate" title={product.added_email || 'Unassigned'}>
              Owner: <span className="font-semibold text-stone-800">{product.added_email || 'Unassigned'}</span>
            </span>
            {onAssignUser && (
              <button type="button" onClick={() => onAssignUser(product)} className="flex-none font-bold text-brand-sky hover:underline">
                Assign
              </button>
            )}
          </p>
        )}

        {hasUrl && (
          <a
            href={product.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex w-fit items-center gap-1.5 text-xs font-semibold text-brand-sky hover:underline"
          >
            <FaExternalLinkAlt className="text-[10px]" aria-hidden="true" />
            {product.source ? `View on ${sourceLabel(product.source)}` : 'Visit Website'}
          </a>
        )}
      </div>

      {/* Actions */}
      {canEdit && (
        <div className="flex flex-col gap-2.5 px-3.5 pb-3.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-sky text-sm font-bold text-white hover:bg-brand-navy"
            >
              <FaEdit className="text-xs" aria-hidden="true" /> Edit
            </button>
            {sold ? (
              <span className="flex h-10 flex-1 items-center justify-center rounded-lg bg-stone-100 px-2 text-xs font-bold text-stone-800">
                Sold{product.sold_at ? ` · ${formatDate(product.sold_at)}` : ''}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onToggleStatus(product)}
                className="flex h-10 flex-1 items-center justify-center rounded-lg border border-stone-300 bg-white text-sm font-bold text-stone-800 hover:bg-stone-50"
              >
                {product.status === 'available' ? 'Reserve' : 'Make Available'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 border-t border-stone-100 pt-2.5">
            {onDuplicate && (
              <button type="button" onClick={() => onDuplicate(product)} className={iconBtn} title="Duplicate" aria-label={`Duplicate ${product.title}`}>
                <FaCopy />
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleVisibility(product)}
              className={iconBtn}
              title={isVisible ? 'Hide' : 'Show'}
              aria-label={`${isVisible ? 'Hide' : 'Show'} ${product.title}`}
            >
              {isVisible ? <FaEye /> : <FaEyeSlash />}
            </button>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => onDelete(product)}
              className={`${iconBtn} text-brand-danger hover:bg-brand-danger-tint`}
              title="Delete"
              aria-label={`Delete ${product.title}`}
            >
              <FaTrash />
            </button>
          </div>
        </div>
      )}
    </article>
  );
};

export default ProductGridCard;
