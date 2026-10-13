import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { DecodedIdToken, getAuth } from "firebase-admin/auth";
import type { Request } from "express";
import { IS_PUBLIC_KEY } from "./public.decorator";

export type AuthenticatedRequest = Request & { firebaseUser: DecodedIdToken };

if (getApps().length === 0) {
  initializeApp({
    credential: applicationDefault(),
    projectId: process.env.FIREBASE_PROJECT_ID,
  });
}

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Brak tokenu uwierzytelniającego.");
    }

    try {
      const token = await getAuth().verifyIdToken(header.slice(7), true);
      if (!token.email || token.email_verified !== true) {
        throw new UnauthorizedException("Adres e-mail nie został potwierdzony.");
      }
      request.firebaseUser = token;
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException("Token użytkownika jest nieprawidłowy.");
    }
  }
}
