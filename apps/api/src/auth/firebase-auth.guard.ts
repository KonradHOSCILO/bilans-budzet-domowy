import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { Request } from "express";
import { projectId, Session } from "../firestore.service";
import { IS_PUBLIC_KEY } from "./public.decorator";

export type AuthenticatedRequest = Request & { firebaseUser: Session };

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext) {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]))
      return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw new UnauthorizedException("Brak tokenu uwierzytelniającego.");
    const idToken = header.slice(7);
    const app = getApps()[0] ?? initializeApp({ projectId: projectId() });
    // Sprawdzenie podpisu, projektu i ważności tokenu nie wymaga prywatnego klucza.
    const token = await getAuth(app)
      .verifyIdToken(idToken)
      .catch(() => {
        throw new UnauthorizedException("Sesja wygasła. Zaloguj się ponownie.");
      });
    if (!token.email || token.email_verified !== true)
      throw new UnauthorizedException("Adres e-mail nie został potwierdzony.");
    request.firebaseUser = { ...token, idToken };
    return true;
  }
}
