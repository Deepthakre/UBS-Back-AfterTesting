import { Role } from '../../models/user.model';

export interface AuthUserPayload {
  id: string;
  phone: string;
  role: Role;
}

declare global {
  namespace Express {
    // eslint-disable-next-line @typescript-eslint/no-empty-interface
    interface Request {
      user?: AuthUserPayload;
    }
  }
}

export {};
