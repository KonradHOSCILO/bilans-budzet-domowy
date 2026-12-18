import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Query } from "@nestjs/common";
import { Session } from "./firestore.service";
import { AppService } from "./app.service";
import { CurrentUser } from "./auth/current-user.decorator";
import { Public } from "./auth/public.decorator";
import {
  CommitImportDto,
  CreateAccountDto,
  CreateCategoryDto,
  CreateTransactionDto,
  PreviewImportDto,
  UpdateProfileDto,
  UpdateTransactionDto,
  UpsertBudgetDto,
} from "./dto";

@Controller()
export class AppController {
  constructor(private readonly service: AppService) {}

  @Public()
  @Get("health")
  health() {
    return { status: "ok" };
  }

  @Get("me")
  me(@CurrentUser() token: Session) {
    return this.service.ensureUser(token);
  }

  @Patch("me")
  updateMe(@CurrentUser() token: Session, @Body() dto: UpdateProfileDto) {
    return this.service.updateProfile(token, dto);
  }

  @Get("accounts")
  accounts(@CurrentUser() token: Session) {
    return this.service.listAccounts(token);
  }

  @Post("accounts")
  createAccount(@CurrentUser() token: Session, @Body() dto: CreateAccountDto) {
    return this.service.createAccount(token, dto);
  }

  @Get("categories")
  categories(@CurrentUser() token: Session) {
    return this.service.listCategories(token);
  }

  @Post("categories")
  createCategory(@CurrentUser() token: Session, @Body() dto: CreateCategoryDto) {
    return this.service.createCategory(token, dto);
  }

  @Delete("categories/:id")
  deleteCategory(@CurrentUser() token: Session, @Param("id") id: string) {
    return this.service.deleteCategory(token, id);
  }

  @Post("imports/preview")
  previewImport(@CurrentUser() token: Session, @Body() dto: PreviewImportDto) {
    return this.service.previewImport(token, dto.fileName, dto.contentBase64);
  }

  @Post("imports/commit")
  commitImport(@CurrentUser() token: Session, @Body() dto: CommitImportDto) {
    return this.service.commitImport(token, dto);
  }

  @Get("transactions")
  transactions(@CurrentUser() token: Session, @Query("page") page?: string) {
    return this.service.listTransactions(token, page);
  }

  @Get("transactions/export")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="transakcje.csv"')
  @Header("Cache-Control", "private, no-store")
  exportTransactions(@CurrentUser() token: Session) {
    return this.service.exportTransactions(token);
  }

  @Post("transactions")
  createTransaction(@CurrentUser() token: Session, @Body() dto: CreateTransactionDto) {
    return this.service.createTransaction(token, dto);
  }

  @Patch("transactions/:id")
  updateTransaction(
    @CurrentUser() token: Session,
    @Param("id") id: string,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.service.updateTransaction(token, id, dto);
  }

  @Delete("transactions/:id")
  deleteTransaction(@CurrentUser() token: Session, @Param("id") id: string) {
    return this.service.deleteTransaction(token, id);
  }

  @Get("budgets")
  budget(@CurrentUser() token: Session, @Query("month") month: string) {
    return this.service.getBudget(token, month);
  }

  @Post("budgets")
  upsertBudget(@CurrentUser() token: Session, @Body() dto: UpsertBudgetDto) {
    return this.service.upsertBudget(token, dto);
  }

  @Delete("budgets/:id")
  deleteBudget(@CurrentUser() token: Session, @Param("id") id: string) {
    return this.service.deleteBudget(token, id);
  }

  @Get("dashboard")
  dashboard(@CurrentUser() token: Session) {
    return this.service.dashboard(token);
  }
}
