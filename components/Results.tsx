export interface Result {
  name: string;
  status: number;
  data?: { code: string } | undefined;
  message?: string | undefined;
}

interface ResultsProps {
  results: Result[];
  busy: boolean;
  onCancel: (code: string) => void;
}

export function Results({ results, busy, onCancel }: ResultsProps) {
  return (
    <div role="status">
      {results.length > 0 && (
        <ul className="results">
          {results.map(({ name, status, data, message }) => (
            <li key={name} className={data ? 'yes' : status === 204 ? '' : 'no'}>
              <b>{name}</b> <span className="status">{status || 'no answer'}</span>
              {data ? (
                <>
                  <p>
                    Booked. The code <code>{data.code}</code> opens this booking and nothing else.
                  </p>
                  <button type="button" disabled={busy} onClick={() => onCancel(data.code)}>
                    Cancel with the code
                  </button>
                </>
              ) : (
                <p>{message}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
