# LinkedIn connections analysis

[Open the app](https://lstehlik2809.github.io/linkedin-connections-analysis/) · [Read the post](https://blog-about-people-analytics.netlify.app/posts/2021-12-16-linkedin-connections-analysis/)

Explore when you connected, which companies appear most often and what people do. Open `docs/index.html` directly for offline use. Keep the files in `docs` together. There is no build step.

The starting view uses 2,400 synthetic contacts. [Connections.csv](docs/Connections.csv) and the embedded sample contain the same rows with empty email fields. Open your own English LinkedIn CSV to replace the example in memory. The app has no analytics, storage or network requests for imported data. Reload to clear it. Table exports and clipboard copies may contain personal data.

## Reading the results

- Each row counts once. Time charts use valid dates only. Monthly and weekday counts pool all years. Dates in the English LinkedIn format and ISO dates are preferred. Ambiguous numeric dates default to day first unless there is evidence of month first.
- Companies and titles are counted as written. Rankings of words and consecutive pairs count occurrences. Common English words are excluded after forming pairs. Set each limit independently from 5 to 45.
- First-name estimates use the GenderInfer US/UK dictionary. Accents are normalized and each row gets one match at most. Estimates can be inaccurate and do not establish gender identity. Unknown names remain in the denominator. The displayed percentages are rounded to one decimal place.
- Search, sort and filter the table independently. Copy or save all filtered rows as CSV or Excel. Year, month and weekday are derived from the connection date.

The current network is a snapshot. It cannot show removed connections or relationships between contacts.

## Reference data

See [notices](docs/NOTICE.txt) for GenderInfer 0.1.0 and tidytext 0.3.2. The sample counts, cumulative totals, all rankings and name estimates were checked against R.
