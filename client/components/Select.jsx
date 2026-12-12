"use client";

import { Children, isValidElement, useEffect, useId, useRef, useState } from "react";

// Grey, theme-coloured replacement for <select>. The browser's own dropdown
// list always uses its system highlight colour (blue on Windows), which CSS
// cannot change, so this draws the list itself.
//
// Usage is the same as <select>: pass value/onChange and <option> children.
// onChange receives { target: { value } } so existing handlers keep working.

// Turn <option> children (including mapped arrays) into plain objects
const readOptions = (children) =>
  Children.toArray(children)
    .filter((child) => isValidElement(child) && child.type === "option")
    .map((child) => {
      const label = Children.toArray(child.props.children).join("");
      return {
        value: child.props.value !== undefined ? String(child.props.value) : label,
        label,
        disabled: Boolean(child.props.disabled),
      };
    });

export default function Select({ value, onChange, children, className = "", disabled = false, id, "aria-label": ariaLabel }) {
  const options = readOptions(children);
  // Width classes (w-full, w-32…) size the wrapper; the button fills it
  const widthClasses = className.split(/\s+/).filter((c) => /^(w-|min-w-|max-w-)/.test(c)).join(" ");
  const buttonClasses = className.split(/\s+/).filter((c) => !/^(w-|min-w-|max-w-)/.test(c)).join(" ");
  const current = String(value ?? "");
  const selectedIndex = options.findIndex((o) => o.value === current);
  const selected = options[selectedIndex] ?? options[0];

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Screen position of the list; fixed so a parent with overflow-hidden cannot cut it off
  const [place, setPlace] = useState(null);
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();

  // Close when clicking anywhere outside
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    // The list is placed on screen, so close it if the page scrolls or resizes
    const onMove = (e) => {
      if (listRef.current && listRef.current.contains(e.target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  // Keep the highlighted option in view while using the keyboard
  useEffect(() => {
    if (!open || active < 0 || !listRef.current) return;
    listRef.current.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const openList = () => {
    if (disabled) return;
    const box = rootRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - box.bottom;
    const openUp = spaceBelow < 270 && box.top > spaceBelow;
    setPlace({
      left: box.left,
      minWidth: box.width,
      ...(openUp ? { bottom: window.innerHeight - box.top + 4 } : { top: box.bottom + 4 }),
    });
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  const choose = (index) => {
    const option = options[index];
    if (!option || option.disabled) return;
    setOpen(false);
    if (option.value !== current) onChange?.({ target: { value: option.value } });
  };

  const move = (step) => {
    if (options.length === 0) return;
    let next = active;
    for (let i = 0; i < options.length; i++) {
      next = (next + step + options.length) % options.length;
      if (!options[next].disabled) break;
    }
    setActive(next);
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
    else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative ${widthClasses || "w-full"}`}>
      <button
        type="button"
        id={id}
        aria-label={ariaLabel}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        className={`${buttonClasses} w-full flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
      >
        <span className="truncate">{selected?.label ?? ""}</span>
        <svg
          className={`w-4 h-4 shrink-0 text-charcoal-500 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && place && (
        <ul
          style={{ position: "fixed", ...place }}
          ref={listRef}
          id={listId}
          role="listbox"
          className="z-[60] min-w-max max-h-64 overflow-auto rounded-lg border border-charcoal-200 bg-surface py-1 shadow-lg text-sm text-ink"
        >
          {options.map((option, index) => {
            const isSelected = index === selectedIndex;
            const isActive = index === active;
            return (
              <li
                key={`${option.value}-${index}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={option.disabled}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(index)}
                className={`px-3 py-2 cursor-pointer select-none ${
                  option.disabled
                    ? "text-charcoal-400 cursor-not-allowed"
                    : isSelected
                      ? "bg-charcoal-800 text-white font-semibold"
                      : isActive
                        ? "bg-charcoal-200 text-ink"
                        : "text-ink"
                }`}
              >
                {option.label}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
