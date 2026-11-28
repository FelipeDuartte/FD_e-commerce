import { useEffect, useMemo, useState } from "react";
import { listSavedDeliveryAddresses } from "../../../shared/services/addressService";
import { searchAddresses } from "../utils/savedAddresses";

export default function SavedAddressPicker({ onSelect }) {
  const [addresses, setAddresses] = useState([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    listSavedDeliveryAddresses()
      .then((list) => !cancelled && setAddresses(list))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  const results = useMemo(() => searchAddresses(addresses, query), [addresses, query]);

  const pick = (address) => {
    onSelect(address);
    setQuery("");
  };

  return (
    <div className="pdv-address-search">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="🔍 Buscar cliente (telefone ou nome)"
        aria-label="Buscar endereço salvo"
      />
      {error && <div className="adm-modal-error">⚠️ {error}</div>}
      {results.length > 0 && (
        <ul className="pdv-address-results">
          {results.map((a, i) => (
            <li key={i}>
              <button type="button" onClick={() => pick(a)}>
                <strong>{a.name || "Sem nome"}</strong>
                {a.phone && <span> · {a.phone}</span>}
                <small>
                  {a.street}, {a.number}
                  {a.complement && ` — ${a.complement}`}
                  {a.district && ` · ${a.district}`}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {query.trim().length >= 2 && results.length === 0 && !error && (
        <p className="pdv-address-empty">Nenhum endereço encontrado</p>
      )}
    </div>
  );
}
