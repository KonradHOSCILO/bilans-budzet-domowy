import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import { DecodedIdToken } from "firebase-admin/auth";
import { AuthenticatedRequest } from "./firebase-auth.guard";

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): DecodedIdToken =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().firebaseUser,
);
