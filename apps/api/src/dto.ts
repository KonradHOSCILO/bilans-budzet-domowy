import {
  IsArray,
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
import { Transform, Type } from "class-transformer";

enum AccountType {
  BANK = "BANK",
  CASH = "CASH",
  SAVINGS = "SAVINGS",
}

function TrimText() {
  return Transform(({ value }) => (typeof value === "string" ? value.trim() : value));
}

export class UpdateProfileDto {
  @TrimText()
  @IsString()
  @IsNotEmpty({ message: "Wpisz imię." })
  @MaxLength(80)
  firstName: string;

  @TrimText()
  @IsString()
  @IsNotEmpty({ message: "Wpisz nazwisko." })
  @MaxLength(100)
  lastName: string;
}

export class CreateAccountDto {
  @TrimText()
  @IsString()
  @IsNotEmpty({ message: "Wpisz nazwę rachunku." })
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
  @TrimText()
  @IsString()
  @IsNotEmpty({ message: "Wpisz nazwę kategorii." })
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

  @TrimText()
  @IsString()
  @IsNotEmpty({ message: "Wpisz nazwę transakcji." })
  @MaxLength(500)
  description: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class UpdateTransactionDto extends CreateTransactionDto {}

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

export class PreviewImportDto {
  @IsString() @IsNotEmpty() @MaxLength(255) fileName: string;
  @IsString() @IsNotEmpty() contentBase64: string;
}

export class CommitImportRowDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/u) date: string;
  @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/u) bookingDate?: string;
  @TrimText()
  @IsString()
  @IsNotEmpty({ message: "Brak nazwy operacji w pliku." })
  @MaxLength(500)
  description: string;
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
