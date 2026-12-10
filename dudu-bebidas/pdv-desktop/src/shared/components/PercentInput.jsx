// Campo de porcentagem: digita "10" e já aparece "10%"; vírgula pra decimal
// ("12,5%"), no máximo 2 casas e 100%. O cursor fica antes do "%". Pra fora
// funciona como um <input type="number">: onChange recebe
// { target: { name, value } } com value "12.5" (ponto) ou "" quando vazio.
const MAX = 100;

// "12.5" → "12,5" (texto que o operador vê antes do %)
const toText = (value) => (value === "" || value == null ? "" : String(value).replace(".", ","));

function parse(text) {
  let clean = text.replace(/[^\d,.]/g, "").replace(".", ",");
  const [int = "", ...rest] = clean.split(",");
  const hasComma = clean.includes(",");
  const dec = rest.join("").slice(0, 2);
  const intPart = int.replace(/^0+(?=\d)/, "");
  clean = hasComma ? `${intPart || "0"},${dec}` : intPart;
  return clean;
}

export default function PercentInput({ value, onChange, name, placeholder = "0%", ...rest }) {
  const shown = toText(value);
  const emit = (next) => onChange?.({ target: { name, value: next, type: "text" } });

  const handleChange = (e) => {
    const raw = e.target.value;
    // Apagou o "%" com backspace: apaga o último dígito.
    const text = shown && raw === shown ? shown.slice(0, -1) : raw;
    const parsed = parse(text);
    if (!parsed) return emit("");
    const n = Number(parsed.replace(",", "."));
    if (n > MAX) return emit(String(MAX));
    // Mantém "12," enquanto o operador ainda vai digitar a casa decimal.
    emit(parsed.replace(",", "."));
  };

  const keepCaretBeforePercent = (el) => {
    const pos = Math.max(0, el.value.length - 1);
    requestAnimationFrame(() => el.setSelectionRange?.(pos, pos));
  };

  return (
    <input
      {...rest}
      name={name}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      value={shown ? `${shown}%` : ""}
      onChange={handleChange}
      onFocus={(e) => {
        keepCaretBeforePercent(e.target);
        rest.onFocus?.(e);
      }}
      onClick={(e) => {
        keepCaretBeforePercent(e.target);
        rest.onClick?.(e);
      }}
    />
  );
}
