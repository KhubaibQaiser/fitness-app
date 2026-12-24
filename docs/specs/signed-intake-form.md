# Signed intake form (client intake PDF)

`GET /v1/clients/{clientId}/credentials.pdf` is the client's signed intake as a consent form. Layout C, the owner's pick of 2026-12-24: the record on the left, the consent and signature in a grey column on the right.

## Invariant

A signed form never changes. The answers and the consent words are copied into `clients.intake` in the same transaction as the signature, and the form prints that copy.

## Acceptance

- Given a client signs, at onboarding or later, when the signature is stored, then `intake.details` and `intake.consentText` are stored with it.
- Given a signed client, when a coach edits their name, weight or goal, then the form still shows what was signed.
- Given a client who signed before details were kept, when the form is made, then it shows the latest details and says "Details as of" with today's date in the client's outlet.
- Given a signed client, when `PATCH /v1/clients/{clientId}` carries `intake`, then it answers 409 `ALREADY_SIGNED` and changes nothing, the other fields included.
- Given a create or an edit whose `intake` carries a signature, then it answers 422. Only onboarding and `POST /v1/clients/{clientId}/signature` store one.
- Given a client with no signature, when the form is asked for, then it answers 422 `SIGNATURE_MISSING`.
- Given a saved signature picture that cannot be read, when the form is made, then it says so in the signature's place and still finishes.
- Given an answer that was never recorded, then the form says "Not given", "None recorded" or "Not recorded", never "No".
- Allergies and intolerances are listed under Health declaration. Dislikes and preferences are not.
- Each measurement is the last value recorded before signing, even when a later weigh-in left it out. Left and right values replace a single arm or thigh value.
- The signing time is in the client's outlet timezone.
- Given long answers, then the record runs on to a second page and the consent and signature stay on the first.

The consent words are `INTAKE_CONSENT_TEXT` (`packages/core`), the same constant the signing step shows. The owner's own clauses replace it when he sends them; earlier forms keep the words they were signed under.

## Known limit

The form uses the PDF's built-in Helvetica, which has Latin letters only. A name in Urdu or Arabic script does not print correctly. The earlier PDF had the same limit.

## Tests

- `apps/api/tests/collect-signature.test.ts`: the stored copy, later edits, older signatures, the 409
- `apps/api/tests/consent-form-rows.test.ts`: the rows and the words for missing answers
- `apps/api/tests/pdf-bundle.test.ts`: the real PDF from a deployed-style bundle, a damaged signature, two pages
- `apps/api/tests/pilot-loop.test.ts`: the endpoint, signed and unsigned
