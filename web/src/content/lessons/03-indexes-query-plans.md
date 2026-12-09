---
title: Indexes and query plans
summary: See how SQLite finds rows, and what an index changes.
order: 3
minutes: 30
concepts: ['index', 'EXPLAIN QUERY PLAN', 'scan vs search', 'composite index']
testedOn: SQLite 3.54.1
quiz:
  - question: "`explain query plan` shows `SCAN reading` for a `where` on an unindexed column. What does that mean?"
    answer: "SQLite reads every row of the table to find the matches"
    wrong:
      - "SQLite jumps straight to the matching rows with a sorted structure"
      - "SQLite read the whole table once and cached it for later queries"
      - "The query was rejected, and SQLite is showing a fallback plan"
    explanation: "`SCAN` means every row is read, one after another. `SEARCH` means SQLite used an index or the primary key to go straight to the matches."
  - question: "A table has an index on `(reader, book)`. Which search cannot use it?"
    answer: "`where book = 'book7'`, because `book` is not its leftmost column"
    wrong:
      - "`where reader = 'reader7'`, because `reader` is not covered alone"
      - "`where reader = 'reader7' and book = 'book7'`, with both columns"
      - "`where reader = 'reader7' order by book`, because of the order"
    explanation: "A multi-column index is sorted by its first column, then the second within it, like a phone book sorted by surname. It helps queries that start from the leftmost columns."
  - question: "Why not simply add an index on every column?"
    answer: "Each index takes space and must be updated on every insert, update and delete"
    wrong:
      - "SQLite refuses to keep more than three indexes on one table"
      - "Extra indexes can change which rows a query returns"
      - "Every index slows down each `select`, even those that never use it"
    explanation: "Indexes are extra data kept in sync with the table, so writes get slower and the file grows. Reads that do not use an index are not slowed by it, and no index changes the result of a query."
updated: '2026-12-08'
---

Without help, the database finds a row by reading the whole table. An **index** is a separate, sorted structure that lets it jump straight to the matching rows, like the index of a book. `explain query plan` shows which method the database chose, without running the query.

## Before you start

Use a fresh shell, then paste:

```sql
.bail off
.mode box
.headers on
.nullvalue NULL
select sqlite_version();
```

## 1. Make a table big enough to matter

This inserts 5000 rows. The `with recursive` part just generates the numbers 1 to 5000.

```sql
create table reading (
  id integer primary key,
  reader text not null,
  book text not null,
  pages_read integer not null
);
with recursive n(i) as (select 1 union all select i + 1 from n where i < 5000)
insert into reading (reader, book, pages_read)
select 'reader' || (i % 200), 'book' || (i % 50), (i * 7) % 400 from n;
select count(*) from reading;
```

## 2. Read a plan

```sql
explain query plan select * from reading where reader = 'reader7';
```

You should see `SCAN reading`. **SCAN means every row is read.** With 5000 rows that is instant, but the work grows with the table.

## 3. Add an index and compare

```sql
create index reading_reader on reading (reader);
```

```sql
explain query plan select * from reading where reader = 'reader7';
```

Now it says `SEARCH reading USING INDEX reading_reader (reader=?)`. **SEARCH means it jumps to the matching rows.** Same query, same answer, different method.

An index only helps the column it covers:

```sql
explain query plan select * from reading where book = 'book7';
```

That is a SCAN again, because there is no index on `book`.

## 4. The primary key is already an index

```sql
explain query plan select * from reading where id = 100;
```

It says `SEARCH ... USING INTEGER PRIMARY KEY`. No `create index` was needed.

## 5. Covering indexes

If the index holds every column the query needs, the table is never touched:

```sql
explain query plan select reader, count(*) from reading where reader = 'reader7' group by reader;
```

The plan says `USING COVERING INDEX`. The query only needed `reader`, and the index contains it.

## 6. Order matters in a multi-column index

```sql
create index reading_reader_book on reading (reader, book);
```

```sql
explain query plan select * from reading where reader = 'reader7' and book = 'book7';
```

```sql
explain query plan select * from reading where book = 'book7';
```

The first query uses both columns. The second is a SCAN: an index on `(reader, book)` is sorted by reader first, so it cannot help a search by `book` alone. **A multi-column index helps queries on its leftmost columns.**

## 7. What stops an index being used

```sql
explain query plan select * from reading where reader like '%7';
```

```sql
explain query plan select * from reading where upper(reader) = 'READER7';
```

Both are SCANs. A pattern that starts with `%` cannot use sorted order, and wrapping the column in a function hides it from the index.

## 8. Indexes have a cost

Every index is extra data to store, and every insert, update and delete must keep it up to date. Look at what you have, then remove one:

```sql
select name, sql from sqlite_schema where type = 'index';
```

```sql
drop index reading_reader;
```

`reading_reader_book` can answer searches on `reader` too, since `reader` is its leftmost column, so the single-column index was redundant. Check that the plan did not get worse:

```sql
explain query plan select * from reading where reader = 'reader7';
```

It is still a `SEARCH`, now `USING INDEX reading_reader_book (reader=?)`.

An index also pays off only when it narrows the search a lot. Here `reader` has 200 distinct values, so a search reads about 25 rows out of 5000. A column with only two values (say `true` and `false`) would still leave half the table to read, so the index saves little and the planner may ignore it.

## Check yourself

1. Which query shapes can use an index on `(reader, book)`, and which cannot?
2. Why would an index on a column with only two distinct values help little?
3. If a table is written to constantly and rarely read, what does each extra index cost you?

The plan wording after `SCAN` and `SEARCH` can differ between SQLite versions. Look for those two words and for `COVERING`.
