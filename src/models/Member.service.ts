import MemberModel from '../schemas/Member.model';

class MemberService {
  private readonly memberModel;

  constructor() {
    this.memberModel = MemberModel;
  }
}

/* SPA */

/*  SSR */

export default MemberService;
