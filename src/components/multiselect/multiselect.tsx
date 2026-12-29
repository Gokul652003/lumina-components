import React, { useState, useCallback, useRef, useEffect, useId, useMemo } from "react";
import { cva } from "class-variance-authority";
import { useFieldA11y } from "../../internal/use-field-a11y";
import styles from "./multiselect.module.scss";

type MultiSelectVariant = "outlined" | "filled" | "flushed";
type MultiSelectSize = "sm" | "md" | "lg";

export interface MultiSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface MultiSelectOptionGroup {
  label: string;
  options: MultiSelectOption[];
}

const multiselectVariants = cva(styles.wrapper, {
  variants: {
    variant: {
      outlined: styles.outlined,
      filled: styles.filled,
      flushed: styles.flushed,
    },
  },
  defaultVariants: {
    variant: "outlined",
  },
});

export interface MultiSelectProps {
  id?: string;
  "aria-label"?: string;
  label?: string;
  helperText?: string;
  error?: string;
  size?: MultiSelectSize;
  variant?: MultiSelectVariant;
  leftIcon?: React.ReactNode;
  onLeftIconClick?: () => void;
  clearable?: boolean;
  placeholder?: string;
  options?: MultiSelectOption[] | MultiSelectOptionGroup[];
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
  dropdownMaxHeight?: number;
}

function isOptionGroup(
  item: MultiSelectOption | MultiSelectOptionGroup
): item is MultiSelectOptionGroup {
  return "options" in item;
}

function flattenOptions(items: MultiSelectOption[] | MultiSelectOptionGroup[]): MultiSelectOption[] {
  return items.reduce<MultiSelectOption[]>((acc, item) => {
    if (isOptionGroup(item)) {
      return acc.concat(item.options);
    }
    return acc.concat(item);
  }, []);
}

export const MultiSelect: React.FC<MultiSelectProps> = ({
  id,
  "aria-label": ariaLabel,
  label,
  helperText,
  error,
  size = "md",
  variant = "outlined",
  leftIcon,
  onLeftIconClick,
  clearable,
  placeholder,
  options,
  value: valueProp,
  defaultValue,
  onChange: onChangeProp,
  disabled,
  className,
  style,
  dropdownMaxHeight,
}) => {
  const [internalValue, setInternalValue] = useState<string[]>(defaultValue ?? []);
  const isControlled = valueProp !== undefined;
  const currentValue = isControlled ? valueProp : internalValue;

  const tagIdPrefix = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightedIdx, setHighlightedIdx] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const flatOptions = useMemo(() => options ? flattenOptions(options) : [], [options]);

  const filteredOptions = useMemo(() => {
    if (!search) return flatOptions;
    const q = search.toLowerCase();
    return flatOptions.filter((o) => o.label.toLowerCase().includes(q));
  }, [flatOptions, search]);

  const selectedSet = useMemo(() => new Set(currentValue), [currentValue]);

  const scrollIntoView = useCallback((idx: number) => {
    setTimeout(() => {
      const items = dropdownRef.current?.querySelectorAll('[data-option-index]');
      if (items && items[idx]) {
        items[idx].scrollIntoView({ block: "nearest" });
      }
    }, 0);
  }, []);

  const handleToggle = useCallback(
    (val: string) => {
      const next = selectedSet.has(val)
        ? currentValue.filter((v) => v !== val)
        : [...currentValue, val];
      if (!isControlled) {
        setInternalValue(next);
      }
      onChangeProp?.(next);
      // Clearing the search brings back the full list, so find the option there.
      const idx = flatOptions.findIndex((o) => o.value === val);
      setSearch("");
      setHighlightedIdx(idx);
      scrollIntoView(idx);
      searchInputRef.current?.focus();
    },
    [currentValue, selectedSet, isControlled, onChangeProp, flatOptions, scrollIntoView]
  );

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!isControlled) {
        setInternalValue([]);
      }
      onChangeProp?.([]);
    },
    [isControlled, onChangeProp]
  );

  const handleRemoveTag = useCallback(
    (val: string) => (e: React.MouseEvent) => {
      e.stopPropagation();
      const next = currentValue.filter((v) => v !== val);
      if (!isControlled) {
        setInternalValue(next);
      }
      onChangeProp?.(next);
    },
    [currentValue, isControlled, onChangeProp]
  );

  const openDropdown = useCallback(() => {
    if (disabled) return;
    setIsOpen(true);
    setHighlightedIdx(0);
    setTimeout(() => searchInputRef.current?.focus(), 0);
  }, [disabled]);

  const closeDropdown = useCallback(() => {
    setIsOpen(false);
    setSearch("");
    setHighlightedIdx(0);
  }, []);

  const handleTriggerClick = useCallback(() => {
    if (disabled) return;
    if (isOpen) {
      closeDropdown();
    } else {
      openDropdown();
    }
  }, [disabled, isOpen, closeDropdown, openDropdown]);

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearch(e.target.value);
      setHighlightedIdx(0);
    },
    []
  );

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Backspace" && !search && currentValue.length > 0) {
        const next = currentValue.slice(0, -1);
        if (!isControlled) {
          setInternalValue(next);
        }
        onChangeProp?.(next);
        return;
      }
      if (e.key === "Escape") {
        if (isOpen) {
          // Tells a surrounding Modal or Drawer that this key press is handled.
          e.preventDefault();
          closeDropdown();
        }
        return;
      }
      if (!isOpen) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter") {
          e.preventDefault();
          openDropdown();
        }
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIdx((prev) => {
          const next = Math.min(prev + 1, filteredOptions.length - 1);
          scrollIntoView(next);
          return next;
        });
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIdx((prev) => {
          const next = Math.max(prev - 1, 0);
          scrollIntoView(next);
          return next;
        });
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const option = filteredOptions[highlightedIdx];
        if (option && !option.disabled) {
          handleToggle(option.value);
        }
        return;
      }
    },
    [search, currentValue, isControlled, onChangeProp, isOpen, filteredOptions, highlightedIdx, handleToggle, closeDropdown, openDropdown, scrollIntoView]
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeDropdown();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [closeDropdown]);

  const sizeClass = styles[size] || styles.md;
  const wrapperClass = `${multiselectVariants({ variant })} ${sizeClass} ${disabled ? styles.disabled : ""} ${error ? styles.error : ""} ${className || ""}`;

  const selectedLabels = useMemo(() => {
    const map = new Map(flatOptions.map((o) => [o.value, o.label]));
    return currentValue.map((v) => ({ value: v, label: map.get(v) || v }));
  }, [currentValue, flatOptions]);

  const { fieldId, messageId, fieldProps } = useFieldA11y({
    id,
    error,
    helperText,
    "aria-describedby": selectedLabels.map((_, i) => `${tagIdPrefix}-${i}`).join(" "),
  });
  const labelId = `${fieldId}-label`;
  const listboxId = `${fieldId}-listbox`;
  const optionId = (idx: number) => `${fieldId}-option-${idx}`;
  const listboxOpen = isOpen && filteredOptions.length > 0;

  const showClear = clearable && currentValue.length > 0 && !disabled;

  const dropdownStyle: React.CSSProperties = dropdownMaxHeight
    ? { "--dropdown-max-height": `${dropdownMaxHeight}px` } as React.CSSProperties
    : {};

  // Keyboard handling lives on the input, so clicks elsewhere mustn't blur it.
  const keepInputFocus = (e: React.MouseEvent) => {
    if (e.target !== searchInputRef.current) e.preventDefault();
  };

  const handleBlur = (e: React.FocusEvent) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) closeDropdown();
  };

  const renderOptionItem = (option: MultiSelectOption, idx: number) => {
    const isSelected = selectedSet.has(option.value);
    const isHighlighted = idx === highlightedIdx;
    return (
      <div
        key={option.value}
        id={optionId(idx)}
        role="option"
        aria-selected={isSelected}
        aria-disabled={option.disabled || undefined}
        data-option-index={idx}
        className={`${styles.option} ${isSelected ? styles.selected : ""} ${isHighlighted ? styles.highlighted : ""} ${option.disabled ? styles.disabled : ""}`}
        onMouseEnter={() => setHighlightedIdx(idx)}
        onClick={() => {
          if (!option.disabled) handleToggle(option.value);
        }}
      >
        <span className={styles.optionLabel}>{option.label}</span>
        {isSelected && (
          <span className={styles.optionCheck}>
            <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" width="12" height="12">
              <path d="M2 6.5L5 9.5L10 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </span>
        )}
      </div>
    );
  };

  const renderDropdown = () => {
    if (!isOpen) return null;
    if (!options) return null;

    if (filteredOptions.length === 0) {
      return (
        <div className={styles.dropdown} style={dropdownStyle} ref={dropdownRef} onMouseDown={keepInputFocus}>
          <div role="status" className={styles.noOptions}>No options found</div>
        </div>
      );
    }

    let globalIdx = 0;

    return (
      <div
        id={listboxId}
        role="listbox"
        aria-multiselectable="true"
        aria-labelledby={label ? labelId : undefined}
        aria-label={label ? undefined : ariaLabel || placeholder || "Options"}
        className={styles.dropdown}
        style={dropdownStyle}
        ref={dropdownRef}
        onMouseDown={keepInputFocus}
      >
        {!search
          ? options.map((item, itemIdx) => {
              if (isOptionGroup(item)) {
                const startIdx = globalIdx;
                globalIdx += item.options.length;
                return (
                  <div key={item.label} role="group" aria-labelledby={`${listboxId}-group-${itemIdx}`}>
                    <div id={`${listboxId}-group-${itemIdx}`} role="presentation" className={styles.optionGroupLabel}>{item.label}</div>
                    {item.options.map((opt) => {
                      const idx = startIdx + item.options.indexOf(opt);
                      return renderOptionItem(opt, idx);
                    })}
                  </div>
                );
              }
              const idx = globalIdx++;
              return renderOptionItem(item, idx);
            })
          : filteredOptions.map((opt, idx) => renderOptionItem(opt, idx))}
      </div>
    );
  };

  return (
    <div ref={containerRef} className={wrapperClass} style={style} onBlur={handleBlur}>
      {label && <label id={labelId} htmlFor={fieldId} className={styles.label}>{label}</label>}
      <div className={`${styles.triggerContainer} ${showClear ? styles.noChevron : ""}`}>
        {leftIcon && (onLeftIconClick ? (
          <button type="button" className={`${styles.leftIcon} ${styles.clickable}`} onClick={onLeftIconClick} tabIndex={-1}>{leftIcon}</button>
        ) : (
          <span className={styles.leftIcon}>{leftIcon}</span>
        ))}
        <div
          className={`${styles.trigger} ${leftIcon ? styles.hasLeftIcon : ""}`}
          onClick={handleTriggerClick}
          onMouseDown={keepInputFocus}
        >
          {selectedLabels.map((item, i) => (
            <span key={item.value} className={styles.tag}>
              <span id={`${tagIdPrefix}-${i}`}>{item.label}</span>
              <button
                type="button"
                className={styles.tagRemove}
                onClick={handleRemoveTag(item.value)}
                disabled={disabled}
                tabIndex={-1}
                aria-label={`Remove ${item.label}`}
              >
                ✕
              </button>
            </span>
          ))}
          <input
            {...fieldProps}
            ref={searchInputRef}
            type="text"
            role="combobox"
            aria-label={ariaLabel}
            aria-autocomplete="list"
            aria-expanded={listboxOpen}
            aria-controls={listboxOpen ? listboxId : undefined}
            aria-activedescendant={listboxOpen && filteredOptions[highlightedIdx] ? optionId(highlightedIdx) : undefined}
            autoComplete="off"
            className={styles.searchInput}
            placeholder={currentValue.length === 0 ? (placeholder || "Select...") : ""}
            value={search}
            onChange={handleSearchChange}
            onKeyDown={handleSearchKeyDown}
            onFocus={() => { if (!isOpen) openDropdown(); }}
            disabled={disabled}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
        {showClear && (
          <button type="button" className={styles.clearBtn} onClick={handleClear} tabIndex={-1} aria-label="Clear all">
            ✕
          </button>
        )}
      </div>
      {renderDropdown()}
      {error && <span id={messageId} className={styles.errorText}>{error}</span>}
      {helperText && !error && <span id={messageId} className={styles.helper}>{helperText}</span>}
    </div>
  );
};

MultiSelect.displayName = "MultiSelect";
