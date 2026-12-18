const passwordRules = [
  { test: (value: string) => value.length >= 12, message: "co najmniej 12 znaków" },
  { test: (value: string) => /[a-ząćęłńóśźż]/u.test(value), message: "mała litera" },
  { test: (value: string) => /[A-ZĄĆĘŁŃÓŚŹŻ]/u.test(value), message: "wielka litera" },
  { test: (value: string) => /\d/u.test(value), message: "cyfra" },
  { test: (value: string) => /[^\p{L}\p{N}\s]/u.test(value), message: "znak specjalny" },
];

export function validatePassword(password: string) {
  return passwordRules.filter((rule) => !rule.test(password)).map((rule) => rule.message);
}
