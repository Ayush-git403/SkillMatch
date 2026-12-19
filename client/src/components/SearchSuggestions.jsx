import React, { useEffect, useState } from "react";
import api from "../api/axios";

export default function SearchSuggestions({ value, onChange, onSearch }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const q = value.trim();
    let cancelled = false;
    setActive(-1);

    if (!q) {
      setItems([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get("/jobs/suggest", { params: { q } });
        if (!cancelled) setItems(data.suggestions || []);
      } catch {
        if (!cancelled) setItems([]);
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value]);

  const select = (text) => {
    onChange(text);
    onSearch(text.trim());
    setOpen(false);
    setActive(-1);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      select(open && items[active] ? items[active].text : value);
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "ArrowDown" && items.length) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp" && items.length) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    }
  };

  return (
    <>
      <input
        type="text"
        placeholder="Job title or skill"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          if (!e.target.value) onSearch("");
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
      />
      {open && value.trim() && items.length > 0 && (
        <ul className="sm-suggestions">
          {items.map((item, index) => (
            <li
              key={`${item.type}-${item.text}`}
              className={index === active ? "active" : ""}
              onMouseDown={(e) => {
                e.preventDefault();
                select(item.text);
              }}
              onMouseEnter={() => setActive(index)}
            >
              <span>{item.text}</span>
              <small>{item.type}</small>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}