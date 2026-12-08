// Campo de valor em reais, no estilo maquininha: o que se digita entra pela
// direita (1, 5, 0, 0 → R$ 15,00) e aparece sempre formatado. Pra fora ele
// se comporta como o <input type="number"> de antes: onChange recebe
// { target: { name, value } } com value "15.00" (ponto, 2 casas) ou "" quando
// vazio — quem usa continua fazendo Number(value).
const MAX_CENTS = 99_999_999_99; // R$ 99.999.999,99

const format = (value) => {
  if (value === "" || value == null) return "";
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

export default function MoneyInput({ value, onChange, name, placeholder = "R$ 0,00", ...rest }) {
  const emit = (next) => onChange?.({ target: { name, value: next, type: "text" } });

  const handleChange = (e) => {
    const digits = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    if (!digits) return emit("");
    const cents = Math.min(Number(digits), MAX_CENTS);
    emit((cents / 100).toFixed(2));
  };

  return (
    <input
      {...rest}
      name={name}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={placeholder}
      value={format(value)}
      onChange={handleChange}
      // O cursor fica sempre no fim: o número cresce pela direita.
      onFocus={(e) => {
        const el = e.target;
        requestAnimationFrame(() => el.setSelectionRange?.(el.value.length, el.value.length));
        rest.onFocus?.(e);
      }}
    />
  );
}
