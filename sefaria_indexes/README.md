# sefaria_indexes

כלי קטן לבחירת ספרים מתוך ספריית [Sefaria](https://www.sefaria.org) ולהעלאת מראי המקומות שלהם (שם בעברית ונתיב) למסד נתונים, דרך API.

נדרש Node.js. אין תלויות להתקנה.

## שימוש

1. **בחירת ספרים:** `npm run gui`, ואז לפתוח את http://localhost:7321. הבחירה נשמרת אוטומטית ב-`output/books_selection.json`.
2. **בדיקה בלי העלאה:** `npm run upload:dry` בונה את הרשומות מול Sefaria ומציג דוגמה.
3. **העלאה:** `npm run upload` שולח את הרשומות ב-`POST /api/sources` לשרת היעד.

## הגדרות

להעלאה יש ליצור בתיקייה זו (`sefaria_indexes/`) קובץ `.env` משלה (לא נשמר ב-git). הוא נפרד מה-`.env` של האפליקציה שבשורש הריפו, אבל `SOURCES_ADMIN_SECRET` חייב להיות זהה בשניהם:

| משתנה | תיאור |
|---|---|
| `TOSHBA_HOST` | כתובת שרת היעד, למשל `http://localhost:3000`, בלי לוכסן בסוף |
| `SOURCES_ADMIN_SECRET` | ה-bearer token שהשרת מצפה לו |

## קבצים

| קובץ | תפקיד |
|---|---|
| `gui_server.js` | ממשק מקומי לבחירת ספרים |
| `upload_sources.js` | בניית הרשומות והעלאתן |
| `select_books.js` | בנייה מחדש של רשימת הספרים מתוך `output/all_books.json`, תוך שמירת הבחירות הקיימות |
| `output/books_selection.json` | רשימת הספרים והבחירה הנוכחית |
| `output/books_selection.backup.json` | עותק של בחירה אחרת, רחבה יותר |
| `reminders.txt` | פקודות שימושיות |
| `sefaria_docs.md` | דף הפתיחה של התיעוד הטכני של Sefaria |

הסקריפט שיצר את `output/all_books.json` הוסר, והוא זמין בהיסטוריה: `git show 90e0635:old/generate_refs.js`. הוא נדרש רק לרענון רשימת הספרים.
