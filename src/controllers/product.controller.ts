import { Request, Response } from 'express';
import Errors, { HttpCode, Message } from '../libs/Error';
import { T } from '../libs/types/common';
import ProductService from '../models/Product.service';
import { AdminRequest, ExtendedRequest } from '../libs/types/member';
import { ProductInput, ProductInquiry } from '../libs/types/product';
import { ProductCollection } from '../libs/enums/product.enum';

const productService = new ProductService();
const productController: T = {};

/* SPA */

productController.getProducts = async (req: Request, res: Response) => {
  try {
    const rawPage = Number(req.query.page);
    const rawLimit = Number(req.query.limit);
    const order = String(req.query.order);
    const collection = String(req.query.productCollection);
    const inquiry: ProductInquiry = {
      order: order === 'productPrice' ? 'productPrice' : 'productViews',
      page: Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1,
      limit:
        Number.isInteger(rawLimit) && rawLimit > 0
          ? Math.min(rawLimit, 50)
          : 12,
    };

    if (
      Object.values(ProductCollection).includes(collection as ProductCollection)
    )
      inquiry.productCollection = collection as ProductCollection;
    if (typeof req.query.search === 'string')
      inquiry.search = req.query.search.trim();

    const result = await productService.getProducts(inquiry);
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

productController.getProduct = async (req: ExtendedRequest, res: Response) => {
  try {
    const result = await productService.getProduct(
      req.member?._id ?? null,
      req.params.id
    );
    res.status(HttpCode.OK).json(result);
  } catch (err) {
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

/* SSR */

productController.getAllProducts = async (req: Request, res: Response) => {
  try {
    console.log('getAllProducts');
    const data = await productService.getAllProducts();

    res.render('products', { products: data });
  } catch (err) {
    console.log('Error, getAllProducts:', err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

productController.createNewProduct = async (
  req: AdminRequest,
  res: Response
) => {
  try {
    console.log('createNewProduct');
    console.log('req.files:', req.files);

    if (!req.files?.length)
      throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATE_FAILED);

    const data: ProductInput = req.body;
    data.productImages = req.files?.map((ele) => {
      return ele.path.replace(/\\/g, '/');
    });

    await productService.createNewProduct(data);

    res.send(
      `<script> alert("Sucessful creation!"); window.location.replace('/admin/product/all') </script>`
    );
  } catch (err) {
    console.log('Error, createNewProduct :', err);
    const message =
      err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;

    res.send(
      `<script> alert("${message}"); window.location.replace('/admin/product/all') </script>`
    );
  }
};

productController.updateChosenProduct = async (req: Request, res: Response) => {
  try {
    console.log('updateChosenProduct');
    const id = req.params.id;

    const result = await productService.updateChosenProduct(id, req.body);

    res.status(HttpCode.OK).json({ data: result });
  } catch (err) {
    console.log('Error, updateChosenProduct  :', err);
    if (err instanceof Errors) res.status(err.code).json(err);
    else res.status(Errors.standard.code).json(Errors.standard);
  }
};

export default productController;
