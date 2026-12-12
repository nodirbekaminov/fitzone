import Errors, { HttpCode, Message } from '../libs/Error';
import { View, ViewInput } from '../libs/types/views';
import ViewModel from '../schemas/View.model';

class ViewService {
  private readonly viewModel;

  constructor() {
    this.viewModel = ViewModel;
  }

  public async checkViewExistence(input: ViewInput): Promise<View | null> {
    return this.viewModel
      .findOne({
        memberId: input.memberId,
        viewRefId: input.viewRefId,
        viewGroup: input.viewGroup,
      })
      .exec();
  }

  public async registerMemberView(input: ViewInput): Promise<boolean> {
    try {
      if (await this.checkViewExistence(input)) return false;

      await this.viewModel.init();
      const viewKey = `${input.viewGroup}:${input.memberId}:${input.viewRefId}`;
      const result = await this.viewModel
        .updateOne(
          { viewKey },
          { $setOnInsert: { ...input, viewKey } },
          { upsert: true }
        )
        .exec();
      return result.upsertedCount === 1;
    } catch (err) {
      if ((err as { code?: number })?.code === 11000) return false;
      console.error('Error, model: registerMemberView', err);
      throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }
  }
}

export default ViewService;
