import { shapeIntoMongooseObjectId } from '../libs/config';
import { ProductStatus } from '../libs/enums/product.enum';
import { ViewGroup } from '../libs/enums/view.enum';
import Errors, { HttpCode, Message } from '../libs/Error';
import { ObjectId } from 'mongoose';
import { T } from '../libs/types/common';
import {
  Product,
  ProductInput,
  ProductInquiry,
  ProductUpdateInput,
} from '../libs/types/product';
import { ViewInput } from '../libs/types/views';
import ProductModel from '../schemas/Product.model';
import ViewService from './View.service';

class ProductService {
  private readonly productModel;
  private readonly viewService;

  constructor() {
    this.productModel = ProductModel;
    this.viewService = new ViewService();
  }

  /* SPA */

  public async getProducts(inquiry: ProductInquiry): Promise<Product[]> {
    const match: T = {
      productStatus: ProductStatus.PROCESS,
    };

    if (inquiry.productCollection) {
      match.productCollection = inquiry.productCollection;
    }

    if (inquiry.search) {
      const escapedSearch = inquiry.search.replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&'
      );

      match.productName = {
        $regex: escapedSearch,
        $options: 'i',
      };
    }

    const sort =
      inquiry.order === 'productPrice'
        ? { productPrice: 1 as const, _id: 1 as const }
        : { productViews: -1 as const, _id: 1 as const };

    const products = await this.productModel
      .find(match)
      .sort(sort)
      .skip((inquiry.page - 1) * inquiry.limit)
      .limit(inquiry.limit)
      .exec();

    return products;
  }

  public async getProduct(
    memberId: ObjectId | null,
    id: string
  ): Promise<Product> {
    const productId = shapeIntoMongooseObjectId(id);

    let result = await this.productModel
      .findOne({
        _id: productId,
        productStatus: ProductStatus.PROCESS,
      })
      .exec();

    if (!result) {
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    }

    if (memberId) {
      const input: ViewInput = {
        memberId,
        viewRefId: productId,
        viewGroup: ViewGroup.PRODUCT,
      };

      const isFirstView = await this.viewService.registerMemberView(input);

      if (isFirstView) {
        const updatedProduct = await this.productModel
          .findByIdAndUpdate(
            productId,
            { $inc: { productViews: 1 } },
            { new: true }
          )
          .exec();

        if (!updatedProduct) {
          throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        }

        result = updatedProduct;
      }
    }

    return result;
  }

  /* SSR */

  public async getAllProducts(): Promise<Product[]> {
    const result = await this.productModel.find().exec();

    if (!result) {
      throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    }

    return result;
  }

  /* CREATE PRODUCT */

  public async createNewProduct(input: ProductInput): Promise<Product> {
    try {
      const productData: ProductInput = {
        ...input,
        productStatus: ProductStatus.PROCESS,
        productViews: 0,
      };

      const newProduct = await this.productModel.create(productData);

      console.log(
        'New product created:',
        newProduct.productName,
        newProduct.productStatus
      );

      return newProduct;
    } catch (err) {
      console.error('Error, model: createNewProduct', err);

      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }

  /* UPDATE PRODUCT */

  public async updateChosenProduct(
    id: string,
    input: ProductUpdateInput
  ): Promise<Product> {
    const productId = shapeIntoMongooseObjectId(id);

    const result = await this.productModel
      .findOneAndUpdate({ _id: productId }, input, {
        new: true,
        runValidators: true,
      })
      .exec();

    if (!result) {
      throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);
    }

    console.log('Updated product:', result.productName);

    return result;
  }
}

export default ProductService;
