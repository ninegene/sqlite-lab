---
title: Relationships, foreign keys and transactions
summary: Keep related tables consistent, and make several changes succeed or fail together.
order: 4
minutes: 35
concepts: ['foreign key', 'ON DELETE', 'foreign_key_check', 'transaction', 'rollback']
testedOn: SQLite 3.54.1
quiz:
  - question: "On a new connection you declare a foreign key and insert a book whose `author_id` has no matching author. What happens?"
    answer: "The insert succeeds, because SQLite enforces foreign keys only after `pragma foreign_keys = on`"
    wrong:
      - "The insert fails with `FOREIGN KEY constraint failed`, because the rule was declared"
      - "The insert succeeds, and SQLite quietly creates an empty author row to match"
      - "The insert succeeds, but queries hide the book until its author exists"
    explanation: "Foreign key enforcement is off by default and is set once per connection. Until you turn it on, the declared rule is not enforced, and `pragma foreign_key_check` finds the orphans."
  - question: "With `on delete cascade`, you delete an author who has three books. What happens to the books?"
    answer: "They are deleted too, because the delete cascades to the child rows"
    wrong:
      - "The delete is refused until the books have been removed first"
      - "They stay, and their `author_id` is set to NULL automatically"
      - "They stay, and keep pointing at the author who no longer exists"
    explanation: "`cascade` passes the delete down to the child rows. `restrict` refuses the delete instead, and `set null` would clear the `author_id`, but only if you declared it."
  - question: "You run `begin`, delete some rows, check the count, then run `rollback`. What state are the rows in?"
    answer: "They are all back, as if the deletes had never run"
    wrong:
      - "They stay deleted, because rollback only closes the transaction"
      - "Only the most recent delete is undone, and the older ones stay"
      - "They are back only if you also run `commit` after the rollback"
    explanation: "A transaction is atomic: `commit` makes every change in it permanent together, and `rollback` undoes every change in it together."
updated: '2026-12-08'
---

A book row stores an `author_id`. Nothing stops that number pointing at an author who does not exist, unless you declare a **foreign key**. A **transaction** groups changes so they all happen or none do. Together they keep your data consistent.

## Before you start

Use a fresh shell, then paste:

```sql
.bail off
.mode box
.headers on
.nullvalue NULL
select sqlite_version();
```

## 1. The surprise: foreign keys may be off

```sql
pragma foreign_keys;
```

It prints 0. For historical reasons, **SQLite does not enforce foreign keys until you turn them on, once per connection.** Keep that in mind: a declared rule is not an enforced rule here. Build the tables first:

```sql
create table author (id integer primary key, name text not null);
create table book (
  id integer primary key,
  title text not null,
  author_id integer not null references author (id)
);
insert into author (id, name) values (1, 'Frank Herbert'), (2, 'William Gibson');
insert into book (title, author_id) values ('Dune', 1);
```

## 2. Create an orphan

Author 99 does not exist, yet this succeeds:

```sql
insert into book (title, author_id) values ('Orphan', 99);
```

```sql
select * from book;
```

Find the damage with a built-in checker:

```sql
pragma foreign_key_check;
```

It names the table, the row id, and the parent table that is missing a row. Remove the orphan:

```sql
delete from book where title = 'Orphan';
```

## 3. Turn enforcement on

```sql
pragma foreign_keys = on;
pragma foreign_keys;
```

Now try the same insert again, and then try deleting an author who still has a book:

```sql
insert into book (title, author_id) values ('Orphan', 99);
```

```sql
delete from author where id = 1;
```

Both fail with `FOREIGN KEY constraint failed`. The database now protects the relationship from both sides.

## 4. Choose what a delete should do

Start over so the rules are declared differently. Reload this page for a fresh shell (in a local `sqlite3`, run `.open :memory:`), paste the setup block again, then:

```sql
pragma foreign_keys = on;
create table author (id integer primary key, name text not null);
create table book (
  id integer primary key,
  title text not null,
  author_id integer not null references author (id) on delete cascade
);
insert into author values (1, 'Frank Herbert'), (2, 'William Gibson');
insert into book (title, author_id) values ('Dune', 1), ('Dune Messiah', 1), ('Neuromancer', 2);
```

With `on delete cascade`, deleting a parent deletes its children:

```sql
delete from author where id = 1;
select * from book;
```

Only Neuromancer is left. Cascading is convenient and dangerous: one delete removed two other rows. The alternative, `on delete restrict`, refuses instead. (With no `on delete` clause you get the default, `no action`, which also refuses, as in step 3.)

```sql
create table loan (id integer primary key, book_id integer references book (id) on delete restrict);
insert into loan (book_id) values (3);
```

```sql
delete from book where id = 3;
```

## 5. Transactions

Changes inside `begin` ... `commit` become permanent together. `rollback` undoes all of them.

```sql
begin;
delete from loan;
delete from book;
select count(*) as books from book;
rollback;
select count(*) as books from book;
```

Inside the transaction there were 0 books. After `rollback` there is 1 again, as if nothing happened. Now keep a change:

```sql
begin;
insert into author values (3, 'Ursula');
commit;
select * from author;
```

This is the **atomic** in ACID: a group of statements is one unit. If the program crashed halfway through a transaction, SQLite would undo the partial work next time the database is opened.

## Check yourself

1. Why did `pragma foreign_key_check` find the orphan even though the insert succeeded?
2. When is `on delete cascade` the right choice, and when would you rather `restrict`?
3. You are moving 100 books from one author to another with 100 separate updates. Why wrap them in one transaction?

SQLite ignores `pragma foreign_keys = on` inside a transaction, so set it before `begin`.
