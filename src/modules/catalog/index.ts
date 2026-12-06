/** Public API of the catalog module: products, formats, images and the customer catalog. */
export type { Product } from "./domain/product";
export { VAT_RATE_OPTIONS_BP } from "./domain/product";
export type { ProductFormat } from "./domain/product-format";
export type { ImageContentType, ProductImage } from "./domain/product-image";
export { MAX_IMAGE_BYTES, MAX_IMAGES_PER_PRODUCT } from "./domain/product-image";
export type {
  CatalogRepository,
  CustomerPriceSource,
  FileStorage,
  OrderableFormatInfo,
  PriceableFormat,
  ProductDetail,
  ProductListPage,
  ProductSummary,
} from "./application/ports";
export {
  makeArchiveProduct,
  makeCreateProduct,
  makeGetProduct,
  makeListProducts,
  makeRestoreProduct,
  makeUpdateProduct,
  PRODUCT_PAGE_SIZE,
} from "./application/manage-products";
export { makeArchiveFormat, makeCreateFormat, makeRestoreFormat, makeUpdateFormat } from "./application/manage-formats";
export { makeDeleteProductImage, makeGetProductImage, makeUploadProductImage } from "./application/product-images";
export {
  makeBrowseCatalog,
  makeGetCatalogProduct,
  type CatalogFormatView,
  type CatalogProductView,
} from "./application/customer-catalog";
