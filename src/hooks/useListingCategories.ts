import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '@/api/client';
import { fetchCategories, type Category } from '@/api/listings';
import { translate } from '@/i18n';

/** Drzewo kategorii z GET /api/listing/categories (z krótkim cache). */
export function useListingCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stan zmieniamy dopiero w callbackach odpowiedzi; `loading` startuje jako true.
  const load = useCallback(
    (force: boolean): Promise<Category[] | undefined> =>
      fetchCategories({ force })
        .then((data) => {
          setCategories(data);
          return data;
        })
        .catch((err: unknown) => {
          setError(getErrorMessage(err, translate('listing.categoriesFailed')));
          return undefined;
        })
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  /** Pobiera drzewo od nowa z pominięciem cache i zwraca je; po błędzie zostaje poprzednie. */
  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    return load(true);
  }, [load]);

  return { categories, loading, error, reload };
}
