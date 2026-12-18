import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { Session } from "../firestore.service";
import { AuthenticatedRequest } from "./firebase-auth.guard";

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Session =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().firebaseUser,
);
