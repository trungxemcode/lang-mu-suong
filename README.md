# L�ng M� Suong tr�n GitHub Pages

Game suy lu?n xa h?i 5-12 ngu?i. GitHub Pages ph?c v? web tinh. Firebase Authentication c?p phi�n ?n danh cho t?ng ngu?i choi. Firebase Realtime Database g?i tr?ng th�i ph�ng theo th?i gian th?c. B?n b� m? link b?ng Safari ho?c Chrome v� d�ng bi?t danh.

## K?t n?i Firebase

1. T?o d? �n ri�ng tr�n Firebase ? g�i Spark. Th�m ?ng d?ng Web v� b?t Authentication  Sign-in method  Anonymous.
2. T?o Realtime Database ? ch? d? Locked. Trong th? Rules, d�n n?i dung `database.rules.json` r?i Publish. C� th? tri?n khai t? d�ng l?nh b?ng `firebase deploy --only database --project ID-DU-AN`.
3. Di?n c?u h�nh Web t? Firebase Project settings v�o `docs/firebase-config.js`, g?m URL ch�nh x�c c?a Realtime Database. D�ng d�ng c?u h�nh Web c�ng khai c?a d? �n. T�i kho?n d?ch v? v� kh�a b� m?t kh�ng d�ng trong web.

## M? link choi

1. D?y ma v�o m?t repo GitHub d�nh cho game. V�o Settings  Pages, ch?n Deploy from a branch, nh�nh `main` v� thu m?c `/docs`.
2. Ch? GitHub Pages b�o d?a ch? da ho?t d?ng. M? d?a ch? d� tr�n di?n tho?i, nh?p t�n, ch?n **T?o ph�ng** r?i b?m **Sao ch�p l?i m?i**. B?n b� d�ng link ho?c nh?p ma 6 ky t?.
3. Ch? ph�ng gi? tab ho?t d?ng d? x? ly lu?t choi. C� th? th?o lu?n b?ng cu?c g?i nh�m Discord, Zalo ho?c Messenger v� d�ng chat ch? trong game. N?u tr�nh duy?t treo tab c?a ch? ph�ng, v�n ch? d?n khi ch? ph�ng m? l?i. T?i l?i trang b?ng c�ng tr�nh duy?t v� c�ng phi�n ?n danh d? ti?p t?c.

## V�ng d?i ph�ng

- Ch? ph�ng b?m **R?i ph�ng** d? d�ng ph�ng ngay. Sau v�n, c� 5 ph�t d? xem k?t qu? ho?c m? v�n m?i.
- Ph�ng h?t h?n sau 2 gi? k? t? thao t�c h?p l? g?n nh?t. N?u v?n c� ngu?i k?t n?i ho?c c� ai m? l?i l?i m?i, tr�nh duy?t s? y�u c?u Firebase x�a ph�ng da h?t h?n.
- Khi m?i thi?t b? da d�ng tab, b?n web tinh kh�ng c� ti?n tr�nh ch?y n?n d? x�a d�ng gi?. Ph�ng h?t h?n b? t? ch?i khi truy c?p l?i. Mu?n d?m b?o x�a v?t ly d�ng l?ch cho c? ph�ng kh�ng du?c m? l?i, c?n m?t ti?n tr�nh d?n d?nh k? b�n ngo�i tr�nh duy?t.
- Firebase gi?i h?n ngu?i choi ch? d?c vai ri�ng v� tr?ng th�i c�ng khai c?a ph�ng. M�y ch? ph�ng ch?y trong tr�nh duy?t c?a ch? ph�ng, v� v?y ch? ph�ng c� th? xem d? li?u b� m?t c?a v�n. N�n d�ng cho nh�m tin nhau.

`npm test` ki?m tra logic ph�ng b?ng Node.js 24. C�c ki?m th? n�y kh�ng c?n k?t n?i Firebase.
