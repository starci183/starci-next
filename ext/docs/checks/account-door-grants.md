# Project check `account-door-grants`

Program `ext/rules/project/account-door-grants.mts`: no arguments, exit 0 is green. Run by the `checks` step of `starci app check`.

## The law

identity-api logs in as `identity_app` and reaches accounts only through the `public.be_auth_*` functions the core migrations make. The grants for that role
stand in `db/grants`, not in a migration, and are applied again after every run of the migrations. So the two lists must agree:

- Every `be_auth_*` function that stands after the last migration of `db/migrations/core` has its line in `db/grants`:
  `grant execute on function public.<name> to identity_app;`. Without it identity-api is refused at its first call of that function.
- Every function a line of `db/grants` opens is made by a core migration. A line without its function stops the grants step of a deploy.

A new account function and its line go in the same commit. The migrations are read in file order: a dropped function needs its line removed, a renamed one needs
its line renamed. The check compares names, not argument lists, and does not see a function made by dynamic SQL.
