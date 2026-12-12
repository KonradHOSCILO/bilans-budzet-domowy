import { Body, Controller, Delete, Get, Header, Headers, Param, Patch, Post, Query } from "@nestjs/common";
import { DecodedIdToken } from "firebase-admin/auth";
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
  UpdateRecurringTransactionDto,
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

  @Public()
  @Post("internal/recurring/run")
  runRecurringTransactions(@Headers("x-cron-secret") secret?: string) {
    return this.service.materializeAllRecurring(secret);
  }

  @Get("me")
  me(@CurrentUser() token: DecodedIdToken) {
    return this.service.ensureUser(token);
  }

  @Patch("me")
  updateMe(@CurrentUser() token: DecodedIdToken, @Body() dto: UpdateProfileDto) {
    return this.service.updateProfile(token, dto);
  }

  @Get("accounts")
  accounts(@CurrentUser() token: DecodedIdToken) {
    return this.service.listAccounts(token);
  }

  @Post("accounts")
  createAccount(@CurrentUser() token: DecodedIdToken, @Body() dto: CreateAccountDto) {
    return this.service.createAccount(token, dto);
  }

  @Get("categories")
  categories(@CurrentUser() token: DecodedIdToken) {
    return this.service.listCategories(token);
  }

  @Post("categories")
  createCategory(@CurrentUser() token: DecodedIdToken, @Body() dto: CreateCategoryDto) {
    return this.service.createCategory(token, dto);
  }

  @Delete("categories/:id")
  deleteCategory(@CurrentUser() token: DecodedIdToken, @Param("id") id: string) {
    return this.service.deleteCategory(token, id);
  }

  @Post("imports/preview")
  previewImport(@CurrentUser() token: DecodedIdToken, @Body() dto: PreviewImportDto) {
    return this.service.previewImport(token, dto.fileName, dto.contentBase64);
  }

  @Post("imports/commit")
  commitImport(@CurrentUser() token: DecodedIdToken, @Body() dto: CommitImportDto) {
    return this.service.commitImport(token, dto);
  }

  @Get("transactions")
  transactions(@CurrentUser() token: DecodedIdToken, @Query("page") page?: string) {
    return this.service.listTransactions(token, page);
  }

  @Get("transactions/export")
  @Header("Content-Type", "text/csv; charset=utf-8")
  @Header("Content-Disposition", 'attachment; filename="transakcje.csv"')
  @Header("Cache-Control", "private, no-store")
  exportTransactions(@CurrentUser() token: DecodedIdToken) {
    return this.service.exportTransactions(token);
  }

  @Post("transactions")
  createTransaction(@CurrentUser() token: DecodedIdToken, @Body() dto: CreateTransactionDto) {
    return this.service.createTransaction(token, dto);
  }

  @Patch("transactions/:id")
  updateTransaction(
    @CurrentUser() token: DecodedIdToken,
    @Param("id") id: string,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.service.updateTransaction(token, id, dto);
  }

  @Delete("transactions/:id")
  deleteTransaction(@CurrentUser() token: DecodedIdToken, @Param("id") id: string) {
    return this.service.deleteTransaction(token, id);
  }

  @Get("budgets")
  budget(@CurrentUser() token: DecodedIdToken, @Query("month") month: string) {
    return this.service.getBudget(token, month);
  }

  @Post("budgets")
  upsertBudget(@CurrentUser() token: DecodedIdToken, @Body() dto: UpsertBudgetDto) {
    return this.service.upsertBudget(token, dto);
  }

  @Delete("budgets/:id")
  deleteBudget(@CurrentUser() token: DecodedIdToken, @Param("id") id: string) {
    return this.service.deleteBudget(token, id);
  }

  @Get("recurring-transactions")
  recurringTransactions(@CurrentUser() token: DecodedIdToken) {
    return this.service.listRecurringTransactions(token);
  }

  @Patch("recurring-transactions/:id")
  updateRecurringTransaction(
    @CurrentUser() token: DecodedIdToken,
    @Param("id") id: string,
    @Body() dto: UpdateRecurringTransactionDto,
  ) {
    return this.service.updateRecurringTransaction(token, id, dto);
  }

  @Delete("recurring-transactions/:id")
  deleteRecurringTransaction(@CurrentUser() token: DecodedIdToken, @Param("id") id: string) {
    return this.service.deleteRecurringTransaction(token, id);
  }

  @Get("dashboard")
  dashboard(@CurrentUser() token: DecodedIdToken) {
    return this.service.dashboard(token);
  }
}
