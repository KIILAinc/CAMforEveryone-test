import React,{useState,useEffect,useRef} from "react";import {Pencil} from "lucide-react";
export function Rename({
  value,
  label,
  save,
}: {
  value: string;
  label: string;
  save: (name: string) => void;
}) {
  const [editing, start] = useState(false);
  const cancel = useRef(false);
  return editing ? (
    <input
      className="rename"
      autoFocus
      aria-label={label}
      defaultValue={value}
      maxLength={50}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === "Escape" || e.key === "Enter") {
          cancel.current = e.key === "Escape";
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        const name = e.target.value.trim();
        if (!cancel.current && name && name !== value) save(name);
        start(false);
      }}
    />
  ) : (
    <button
      className="icon"
      aria-label={label}
      title={label}
      onClick={() => {
        cancel.current = false;
        start(true);
      }}
    >
      <Pencil size={15} />
    </button>
  );
}
