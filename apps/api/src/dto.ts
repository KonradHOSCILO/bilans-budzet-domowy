import { AccountType } from "@prisma/client";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
  ArrayMaxSize,
} from "class-validator";
import { Type } from "class-transformer";

export class UpdateProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  firstName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName: string;
}

export class CreateAccountDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsEnum(AccountType)
  type: AccountType;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  institution?: string;

  @Matches(/^-?\d+(\.\d{1,2})?$/u)
  openingBalance: string;
}

export class CreateCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @Matches(/^#[0-9A-Fa-f]{6}$/u)
  color: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}

export class CreateTransactionDto {
  @IsUUID()
  accountId: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsIn(["INCOME", "EXPENSE"])
  direction: "INCOME" | "EXPENSE";

  @Matches(/^\d+(\.\d{1,2})?$/u)
  amount: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/u)
  date: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;

  @IsOptional()
  @IsBoolean()
  recurringMonthly?: boolean;
}

export class UpdateTransactionDto {
  @IsUUID()
  accountId: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsIn(["INCOME", "EXPENSE"])
  direction: "INCOME" | "EXPENSE";

  @Matches(/^\d+(\.\d{1,2})?$/u)
  amount: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/u)
  date: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class UpsertBudgetDto {
  @Matches(/^\d{4}-\d{2}$/u)
  month: string;

  @IsUUID()
  categoryId: string;

  @Matches(/^\d+(\.\d{1,2})?$/u)
  plannedAmount: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  comment?: string;
}

export class UpdateRecurringTransactionDto {
  @IsBoolean()
  active: boolean;
}

export class PreviewImportDto {
  @IsString() @IsNotEmpty() @MaxLength(255) fileName: string;
  @IsString() @IsNotEmpty() contentBase64: string;
}

export class CommitImportRowDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/u) date: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/u) bookingDate?: string;
  @IsString() @IsNotEmpty() @MaxLength(500) description: string;
  @Matches(/^[+-]?\d+(?:\.\d{1,2})?$/u) amount: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsString() @MaxLength(100) bankCategory?: string;
  @IsOptional() @IsString() @MaxLength(255) counterparty?: string;
  @IsOptional() @IsString() @MaxLength(150) bankTransactionId?: string;
}

export class CommitImportDto {
  @IsUUID() accountId: string;
  @Matches(/^[a-f0-9]{64}$/u) fileHash: string;
  @IsString() @IsNotEmpty() @MaxLength(255) fileName: string;
  @IsIn(["CSV", "HTML", "PDF"]) format: "CSV" | "HTML" | "PDF";
  @IsIn(["MBANK", "ERSTE"]) sourceBank: "MBANK" | "ERSTE";
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => CommitImportRowDto)
  rows: CommitImportRowDto[];
}
