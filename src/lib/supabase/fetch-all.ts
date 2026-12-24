/** Supabase returns at most this many rows per request (its default API limit). */
const PAGE = 1000;

/**
 * Reads every row of a query, a page at a time. `page` must sort by something unique,
 * or rows can repeat or go missing between pages.
 */
export async function fetchAll<Row>(
  page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
  max = Infinity,
): Promise<Row[]> {
  const rows: Row[] = [];
  while (rows.length < max) {
    const to = Math.min(rows.length + PAGE, max) - 1;
    const wanted = to - rows.length + 1;
    const { data, error } = await page(rows.length, to);
    if (error) throw new Error(`fetchAll: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < wanted) break;
  }
  return rows;
}
