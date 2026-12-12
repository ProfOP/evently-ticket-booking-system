# Screenshot gallery

All images were captured from the running Evently app with Playwright and Chromium. Desktop captures use a 1440×900 viewport; mobile captures use 390×844. “Full page” captures extend to the document height. The connectivity image uses Playwright to simulate an unavailable API and records the real app's recoverable error state.

## Desktop

| File | State and workflow | Viewport |
| --- | --- | --- |
| `desktop/01-login-desktop.png` | Login form | 1440×900 viewport |
| `desktop/02-registration-desktop.png` | Registration form | 1440×900 viewport |
| `desktop/03-event-dashboard-desktop.png` | Event dashboard first viewport | 1440×900 viewport |
| `desktop/04-event-dashboard-full-page.png` | Full dashboard and seeded upcoming events | 1440×900 full page |
| `desktop/05-event-search-results-desktop.png` | Event-name search results | 1440×900 full page |
| `desktop/06-event-filters-expanded-desktop.png` | Expanded venue/category/date/price filters | 1440×900 full page |
| `desktop/07-event-filtered-results-desktop.png` | Category-filtered results | 1440×900 full page |
| `desktop/08-no-search-results-desktop.png` | Successful search with no matches and clear action | 1440×900 full page |
| `desktop/09-sold-out-event-desktop.png` | Comedy category including a sold-out event | 1440×900 full page |
| `desktop/10-booking-dialog-desktop.png` | Booking dialog with one ticket selected | 1440×900 viewport |
| `desktop/11-booking-multiple-tickets-desktop.png` | Two-ticket selection and calculated total | 1440×900 viewport |
| `desktop/12-booking-success-desktop.png` | Successful booking feedback | 1440×900 viewport |
| `desktop/13-my-bookings-desktop.png` | Booking history page | 1440×900 full page |
| `desktop/14-confirmed-booking-desktop.png` | Confirmed booking card | 1440×900 viewport |
| `desktop/15-cancellation-confirmation-desktop.png` | Accessible cancellation confirmation dialog | 1440×900 viewport |
| `desktop/16-cancelled-booking-desktop.png` | Cancelled booking retained in history | 1440×900 full page |
| `desktop/17-empty-booking-history-desktop.png` | Genuine empty booking history | 1440×900 full page |
| `desktop/18-admin-dashboard-desktop.png` | Organizer dashboard and live metrics | 1440×900 full page |
| `desktop/19-admin-event-list-desktop.png` | Organizer event roster | 1440×900 viewport |
| `desktop/20-admin-create-event-desktop.png` | Filled create-event dialog before save | 1440×900 full page |
| `desktop/21-admin-edit-event-desktop.png` | Edit-event dialog | 1440×900 full page |
| `desktop/22-admin-add-seats-desktop.png` | Add-seats dialog | 1440×900 viewport |
| `desktop/23-admin-delete-confirmation-desktop.png` | Accessible delete confirmation dialog | 1440×900 viewport |
| `desktop/24-admin-event-created-desktop.png` | Newly created event in the organizer roster | 1440×900 full page |
| `desktop/25-admin-event-management-desktop.png` | Organizer roster after the temporary event is removed | 1440×900 full page |
| `desktop/26-connectivity-error-desktop.png` | API failure message and working retry action | 1440×900 full page |
| `desktop/27-validation-error-desktop.png` | Invalid login response | 1440×900 viewport |
| `desktop/28-unauthorized-access-desktop.png` | Regular user redirected from the organizer route | 1440×900 viewport |
| `desktop/29-not-found-desktop.png` | Not-found route | 1440×900 viewport |

## Mobile

| File | State and workflow | Viewport |
| --- | --- | --- |
| `mobile/30-login-mobile.png` | Login form | 390×844 viewport |
| `mobile/31-registration-mobile.png` | Registration form | 390×844 viewport |
| `mobile/32-event-dashboard-mobile.png` | Dashboard first viewport | 390×844 viewport |
| `mobile/33-event-dashboard-full-page-mobile.png` | Full dashboard and event cards | 390×844 full page |
| `mobile/34-event-search-mobile.png` | Event-name search | 390×844 full page |
| `mobile/35-event-filters-mobile.png` | Expanded mobile filters | 390×844 full page |
| `mobile/36-booking-dialog-mobile.png` | Mobile booking dialog | 390×844 viewport |
| `mobile/37-booking-success-mobile.png` | Mobile booking success | 390×844 viewport |
| `mobile/38-my-bookings-mobile.png` | Mobile booking history | 390×844 full page |
| `mobile/39-cancellation-mobile.png` | Mobile cancellation confirmation | 390×844 viewport |
| `mobile/40-cancelled-booking-mobile.png` | Cancelled booking on mobile | 390×844 full page |
| `mobile/41-admin-dashboard-mobile.png` | Mobile organizer roster and metrics | 390×844 full page |
| `mobile/42-admin-create-event-mobile.png` | Mobile create-event form | 390×844 full page |
| `mobile/43-admin-edit-event-mobile.png` | Mobile edit-event form | 390×844 full page |
| `mobile/44-admin-add-seats-mobile.png` | Mobile add-seats dialog | 390×844 viewport |
| `mobile/45-mobile-navigation.png` | Mobile navigation while authenticated | 390×844 viewport |

## Initial captures

These three earlier captures are preserved from the first browser verification and are also real application images:

| File | State | Viewport |
| --- | --- | --- |
| `events-desktop.png` | Event discovery dashboard | Desktop |
| `events-mobile.png` | Event discovery dashboard | Mobile |
| `organizer-desktop.png` | Organizer dashboard | Desktop |

Total: 48 PNG files — 29 named desktop captures, 16 named mobile captures, and 3 initial captures. Recreate the named gallery with `npm run test:e2e` after setting `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`.
