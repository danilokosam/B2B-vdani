/** A named set of prices assigned to customers (prices themselves arrive in Milestone 2). */
export interface PriceList {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
}
