---
title: Asking questions with SELECT
summary: Filter, sort, group and join. Meet NULL and its surprises.
order: 2
minutes: 35
concepts: ['SELECT', 'WHERE', 'GROUP BY', 'JOIN', 'NULL']
testedOn: SQLite 3.54.1
quiz:
  - question: "What does `select title from book where genre = null` return?"
    answer: "No rows, because comparing anything to NULL gives unknown, never true"
    wrong:
      - "The books whose genre is empty, because = null matches missing values"
      - "An error, because the = operator cannot be used with NULL"
      - "Every book, because NULL is treated as matching any value"
    explanation: "A comparison with NULL is neither true nor false but unknown, and `where` keeps only true rows. Use `is null` to find missing values."
  - question: "What is the difference between `where` and `having`?"
    answer: "`where` filters rows before grouping; `having` filters the groups afterwards"
    wrong:
      - "`where` filters rows after grouping; `having` filters them before"
      - "`where` works on text columns, and `having` works on number columns"
      - "`having` is only allowed in queries that join two or more tables"
    explanation: "`where` decides which rows go into the groups, so it cannot use an aggregate such as `count(*)`. `having` looks at each finished group, so it can."
  - question: "You want every author listed with a book count, including an author with no books. Which query is right?"
    answer: "A `left join` from author to book, counting with `count(b.id)`"
    wrong:
      - "A plain `join`, because it keeps the rows of both tables"
      - "A `left join` counting with `count(*)`, which gives 0 for that author"
      - "A `cross join`, because it pairs every author with every book"
    explanation: "A plain `join` drops authors with no books. After a `left join` the missing author still has one joined row, so `count(*)` gives 1; `count(b.id)` skips the NULL and gives 0."
updated: '2026-12-08'
---

The point of a database is answering questions. `select` reads data without changing it, and you can combine its parts in almost any order. In this lab you build a small library and ask it questions.

## Before you start

Use a fresh shell (reload this page, or start `sqlite3 :memory:`), then paste:

```sql
.bail off
.mode box
.headers on
.nullvalue NULL
select sqlite_version();
```

## 1. Seed the data

Two tables: authors, and books that point at an author. Notice that the new writer has no books yet, and one book has no genre. Both gaps matter later.

```sql
create table author (id integer primary key, name text not null, country text);
create table book (
  id integer primary key,
  title text not null,
  author_id integer not null,
  year integer,
  pages integer,
  genre text
);
insert into author (id, name, country) values
  (1, 'Frank Herbert', 'US'),
  (2, 'William Gibson', 'CA'),
  (3, 'Ursula K. Le Guin', 'US'),
  (4, 'Octavia Butler', 'US'),
  (5, 'New Writer', null);
insert into book (title, author_id, year, pages, genre) values
  ('Dune', 1, 1965, 412, 'sci-fi'),
  ('Dune Messiah', 1, 1969, 256, 'sci-fi'),
  ('Neuromancer', 2, 1984, 271, 'sci-fi'),
  ('Count Zero', 2, 1986, 256, 'sci-fi'),
  ('The Dispossessed', 3, 1974, 387, 'sci-fi'),
  ('A Wizard of Earthsea', 3, 1968, 183, 'fantasy'),
  ('Kindred', 4, 1979, 264, null),
  ('Parable of the Sower', 4, 1993, 345, 'sci-fi');
```

## 2. Filter and sort

`where` keeps rows that match, `order by` sorts them, and `like` matches a pattern (`%` stands for any text).

```sql
select title, year from book where year >= 1980 order by year desc;
```

```sql
select title from book where title like 'Dune%';
```

```sql
select distinct genre from book;
```

`limit` keeps only the first rows, which is most useful after `order by`:

```sql
select title, pages from book order by pages desc limit 3;
```

## 3. Summarise with aggregates

Aggregates collapse many rows into one value.

```sql
select count(*), count(genre), min(year), max(year), round(avg(pages), 1) as avg_pages from book;
```

`count(*)` is 8 but `count(genre)` is 7. **`count(column)` skips NULLs; `count(*)` counts rows.**

`group by` makes one summary row per group, and `having` filters the groups after they are made (`where` filters rows before).

```sql
select genre, count(*) as books from book group by genre order by books desc, genre;
```

```sql
select author_id, count(*) as books, sum(pages) as total_pages
from book group by author_id having count(*) > 1;
```

## 4. Join two tables

The `author_id` column stores an author's `id`. A **join** puts the matching rows side by side.

```sql
select a.name, b.title
from book b join author a on a.id = b.author_id
where a.country = 'US'
order by a.name, b.year;
```

A plain `join` drops authors with no books. A `left join` keeps every author on the left, and fills the right side with NULL when nothing matches:

```sql
select a.name, count(b.id) as books
from author a left join book b on b.author_id = a.id
group by a.id
order by books, a.name;
```

New Writer appears with 0. Try it with plain `join` and see who disappears.

## 5. NULL is not a value

Predict the results before you run these. This is the most common source of wrong answers in SQL.

```sql
select title from book where genre = null;
```

It returns nothing, not even an error. Comparing anything to NULL gives NULL (unknown), and `where` keeps only true rows. Use `is null`:

```sql
select title from book where genre is null;
```

Now the other side of the coin:

```sql
select title from book where genre != 'sci-fi';
```

Kindred is not listed, although its genre is not `sci-fi`: its genre is unknown, so the test is unknown. Last, see the rules directly:

```sql
select 1 = null, null = null, null is null, 1 + null;
```

## Check yourself

1. Change the `limit` query so it shows the three **shortest** books. Two books tie on page count: how would you make their order predictable?
2. Why does `where genre = null` return nothing?
3. How would you list the books that are not sci-fi **including** the ones with no genre? (Hint: `genre is null or genre != 'sci-fi'`, or the operator `is not`.)
4. What is the difference between `where` and `having`?
