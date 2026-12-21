import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '@/api/client';
import { fetchCategories, type Category } from '@/api/listings';

/** Drzewo kategorii z GET /api/listing/categories (z cache na czas sesji). */
export function useListingCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stan zmieniamy dopiero w callbackach odpowiedzi; `loading` startuje jako true.
  const load = useCallback(
    (force: boolean) =>
      fetchCategories({ force })
        .then((data) => setCategories(data))
        .catch((err: unknown) => setError(getErrorMessage(err, 'Nie udało się pobrać kategorii')))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  /** Pobiera listę od nowa z pominięciem cache. */
  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    return load(true);
  }, [load]);

  return { categories, loading, error, reload };
}
