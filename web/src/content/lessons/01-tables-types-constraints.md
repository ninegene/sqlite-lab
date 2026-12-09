---
title: Tables, types and constraints
summary: Create a table, insert rows, and see what the database accepts and refuses.
order: 1
minutes: 25
concepts: ['tables', 'primary key', 'NOT NULL', 'CHECK', 'type affinity']
testedOn: SQLite 3.54.1
quiz:
  - question: "You insert the text `'hello'` into a column declared `year integer` in an ordinary (non-strict) SQLite table. What happens?"
    answer: "It is stored as text, because the declared type is only a preference"
    wrong:
      - "The insert fails, because text cannot go into an integer column"
      - "It is stored as 0, because text that is not a number converts to zero"
      - "It is stored as NULL, because the value does not fit the column"
    explanation: "In SQLite a column's type is an affinity: a preference, not a rule. Text that cannot convert to a number is kept as text. A `strict` table is the way to enforce the declared type."
  - question: "You insert a book without giving a value for `year`, which has no `not null`. What does `select year` show for it?"
    answer: "NULL, which means no value, not zero and not an empty string"
    wrong:
      - "0, because zero is the default for an integer column"
      - "An empty string, because the column was left blank"
      - "Nothing: the insert fails because every column needs a value"
    explanation: "A column with no value holds NULL. It is distinct from zero and from an empty string, and only `not null` or a primary key forces a value to be given."
  - question: "One statement, `insert ... values (...), (...), (...)`, has a second row that breaks a `check` rule. What state is the table in afterwards?"
    answer: "Unchanged: the whole failed statement made no changes at all"
    wrong:
      - "Only the first row is stored, because it came before the bad one"
      - "The bad row is stored with the offending column set to NULL"
      - "Every row is stored, and the bad one is flagged as invalid"
    explanation: "A single SQL statement is all or nothing. When a constraint fails, SQLite undoes everything that statement did, which is why `select count(*)` still showed 3 in the lab."
updated: '2026-12-05'
---

A database is a set of **tables**. Each table has named **columns**, and every row stores one value per column. **Constraints** are rules the database enforces for you, so bad data never gets in.

In this lab you create one table and then try to break it.

## Before you start

Use the shell on the right, or run `sqlite3 :memory:` in a terminal. An in-memory database disappears when you close the shell, which is what you want for practice.

Paste this block first. It makes the output readable and stops a failed statement from ending the rest of what you paste.

```sql
.bail off
.mode box
.headers on
.nullvalue NULL
select sqlite_version();
```

This lab was tested on 3.54.1. A different version may print slightly different text, but the ideas are the same.

> `.something` lines are **shell commands**: they configure the `sqlite3` program and are not SQL. Everything else is **SQL**, ends with a semicolon, and works in any SQLite.

## 1. Create a table

```sql
create table book (
  id integer primary key,
  title text not null,
  author text not null,
  year integer,
  pages integer check (pages > 0)
);
```

Look at what you made:

```sql
.schema book
```

`.schema` prints the SQL that SQLite stored when you created the table. The database keeps its own definition of itself.

Four rules are in that statement:

- `primary key`: the `id` column identifies a row. It must be unique, and in SQLite an `integer primary key` fills itself in if you leave it out.
- `not null`: `title` and `author` must have a value.
- `check (pages > 0)`: a page count has to be positive.
- `year` has no rule, so it may be empty.

## 2. Insert rows

```sql
insert into book (title, author, year, pages) values ('Dune', 'Frank Herbert', 1965, 412);
insert into book (title, author, year, pages) values ('Neuromancer', 'William Gibson', 1984, 271);
insert into book (title, author) values ('Unfinished Draft', 'A. Writer');
```

```sql
select * from book;
```

You never gave `id` a value, and each row got one anyway. The draft's `year` and `pages` show `NULL` because we told the shell to print missing values that way. **NULL means "no value".** It is not zero and not an empty string.

## 3. Make the rules fail

Run each of these on its own, and read the message before the next one. Predict first: which rule do you expect to complain?

```sql
insert into book (title, author, year, pages) values ('Ghost', null, 2000, 100);
```

```sql
insert into book (title, author, pages) values ('Bad Pages', 'Someone', -5);
```

```sql
insert into book (id, title, author) values (1, 'Copycat', 'Someone');
```

Each statement fails and changes nothing. Confirm it:

```sql
select count(*) from book;
```

You should still see 3.

## 4. Types are looser than you expect

Most databases refuse a word in a number column. SQLite, by default, tries to convert the value and otherwise keeps it as it is.

```sql
create table loose (n integer);
insert into loose values ('42'), ('3.0'), ('hello'), (7.5);
select n, typeof(n) from loose;
```

Notice that `'42'` became an integer, `'3.0'` became `3`, `'hello'` stayed text, and `7.5` stayed a real number. The column says `integer`, but it is only a preference (called **type affinity**).

A `strict` table enforces the declared type:

```sql
create table tight (n integer) strict;
insert into tight values ('42');
```

```sql
insert into tight values ('hello');
```

```sql
select n, typeof(n) from tight;
```

The first insert worked because `'42'` converts cleanly. The second failed.

## Check yourself

1. Which column would you add `not null` to if every book must have a page count? What happens to the rows you already have?
2. Why is `check (pages > 0)` better than trusting the application to send valid data?
3. After the failed inserts in step 3, how many rows does `book` have, and why?

## Clean up

Nothing to do: close the shell, or reload this page, and the database is gone.
