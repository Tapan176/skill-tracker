---
title: "Forms in React"
summary: "Controlled vs uncontrolled inputs, every common input type, React Hook Form with Zod validation, React 19 form actions with useActionState, field arrays, and validation UX that stays accessible."
parent: null
order: 60
level: intermediate
tags: [react, forms, validation, react-hook-form, zod]
updated: 2026-12-09
sources:
  - https://react.dev/reference/react-dom/components/input
  - https://react.dev/reference/react/useActionState
  - https://react-hook-form.com/docs
  - https://zod.dev
  - https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms
---

## TL;DR

A **form** collects user input and sends it somewhere. In React you either keep each input's value in state (**controlled**) or let the browser own the value and read it when needed (**uncontrolled**). For real apps, a library such as **React Hook Form** (uncontrolled, fast, few re-renders) plus a **Zod** schema (one source of truth for validation and types) is the common choice. React 19 adds **form actions** (`<form action={fn}>`) and `useActionState`, which handle submission, pending state and server errors without hand-written `onSubmit` plumbing. Good forms are mostly about validation UX and accessibility, not about state.

## Explained simply

### The problem, before any jargon

A signup form looks simple: a few boxes and a button. The work hides behind it. Where is each value kept while the user types? When do you tell them "that email is not valid": on every keystroke, when they leave the box, or when they press the button? What if the server says the email is already taken? What if someone skips your page and sends bad data straight to your server? And can a screen reader user tell which field is wrong?

The browser already handles some of this: an HTML `<form>` submits on Enter, `type="email"` and `required` give basic checks, and password managers fill fields in. React's job is to add the rest without fighting the browser. This topic is about the few decisions that make that work.

### The picture to keep in your head

Picture a paper application form at a bank counter, and a clerk.

- A **controlled input** is a clerk who watches every letter you write and copies it into their own ledger. The ledger, which is React **state**, is the truth: the box shows whatever the ledger says. In code, the input gets `value` from state and an `onChange` handler that updates state on every keystroke. Easy to check or reformat as you type, but the component **re-renders** (runs again to redraw) on every letter.
- An **uncontrolled input** is you filling in the paper yourself, and the clerk reads it only when you hand it in. The browser keeps the value. You read everything at submit time with **`FormData`**, a browser object that collects every input that has a `name` attribute. Less work, no re-render per letter.
- **React Hook Form** (often shortened to RHF) is a smart clerk who lets you write on paper but glances at it at checkpoints you choose, such as when you leave a box. It keeps uncontrolled inputs but still gives you error messages and a "submitting" flag.
- **Zod** is the checklist on the clerk's desk: "email must look like an email, password at least 12 characters, age a number 18 or over". This checklist is called a **schema**. One schema can check data in the browser and again on the server, and can also generate the TypeScript type for the form.
- **Validation** is running the checklist. **Client-side** validation (in the browser) is about speed and friendliness. **Server-side** validation is about safety: anyone can bypass the browser, so the server must run the checklist again.
- A **form action** (React 19) is a slot in the wall: you drop the whole form in, and a function receives its `FormData`. `useActionState` adds a "result" note and a "still processing" light (`isPending`).

### Step by step: one signup with React Hook Form and Zod

Take the signup form from this page. It uses the schema (email, password of 12+ characters, matching confirm, age 18+, terms ticked) and `mode: "onTouched"`, meaning: first check a field when the user leaves it, then re-check it on every change after that.

| Step | User does | What RHF and Zod do | What the user sees |
| --- | --- | --- | --- |
| 1 | Types `anna@` in Email | Nothing yet: field not touched | No error |
| 2 | Presses Tab to leave | Field touched, runs the email rule: fails | "Enter a valid email" |
| 3 | Goes back, adds `site.com` | Now re-checks on each change: passes | Error disappears |
| 4 | Types `16` in Age, tabs away | Input gives the string `"16"`, `z.coerce.number()` turns it into 16, min 18 fails | "Must be 18 or over" |
| 5 | Changes it to `30` | Passes | Error disappears |
| 6 | Fills the rest, presses Sign up | `handleSubmit` runs the whole schema: all pass, so it calls `onSubmit` with typed data | Button shows "Saving..." (`isSubmitting`) |
| 7 | Server answers 409 (email exists) | Code calls `setError("email", ...)` | "That email is already registered" under Email; everything typed is kept |

Notice three things. The user was not nagged while still typing in step 1. Every number came in as a string and needed converting (step 4). And the server had the final word on something the browser could not know (step 7).

### Controlled or uncontrolled: how to choose

Use **controlled** inputs for a small form where you need live behaviour: formatting a phone number as it is typed, showing field B only when field A has a certain value. Use **uncontrolled** inputs (plain `FormData`, or React Hook Form) for large forms, simple submits and file uploads, which can never be controlled. Two classic mistakes with controlled inputs: giving `value` without `onChange` makes the box read-only, and starting state as `undefined` then setting a string makes React warn that the input switched from uncontrolled to controlled. Start with `""`.

### When to show errors

- **On submit**: show everything after the first attempt. A safe default.
- **On blur / on touched**: check a field when the user leaves it. The best balance for most forms.
- **On change**: check every keystroke. Only for things like password-strength meters.
- **On the server**: always, and for anything that needs the database, such as "is this username taken?".

### Making errors usable for everyone

Every input needs a visible `<label>`; placeholder text is not a label. Mark a wrong field with `aria-invalid="true"` and point it at its message with `aria-describedby`, so a screen reader reads the message. Say how to fix the problem ("At least 12 characters"), not just "Invalid". Keep the submit button enabled so users can discover what is wrong, and disable it only while the request is in flight to prevent double submits.

### How you will use this

- A login or contact form with three fields: uncontrolled inputs and `FormData`, or a React 19 form action.
- A big signup, checkout or settings form: React Hook Form with a Zod schema shared with the server.
- A list of rows the user can add and remove: RHF's `useFieldArray`, using its generated `id` as the React key, never the row index.
- A date picker or select from a component library that has no ref: wrap it in RHF's `Controller`.
- A Next.js app with Server Actions: `useActionState`, so the form works even before JavaScript loads.

## Core idea

### The browser already does a lot

An HTML `<form>` with inputs, a submit button and `required`, `type="email"`, `min`, `pattern` attributes already gives you keyboard submit (Enter), native validation bubbles, autofill and password-manager support. React forms should build on this, not fight it. Key vocabulary:

- **Controlled input**: React state is the single source of truth. The input's `value` comes from state and `onChange` updates it.
- **Uncontrolled input**: the DOM holds the value. You read it on submit (via `FormData` or a **ref**, a handle to the DOM node, see [[react-refs]]) and may set `defaultValue` for the initial value.
- **Validation**: checking input against rules. **Client-side** validation gives instant feedback; **server-side** validation is the only one you can trust, because users can bypass the browser.
- **Schema**: a declarative description of valid data (types, lengths, formats). Zod, Valibot and Yup are schema libraries.
- **Action**: in React 19, a function (often async) passed to `<form action>` that runs inside a **transition** (a non-urgent update, see [[react-concurrent]]).

### Controlled inputs

```tsx
const [email, setEmail] = useState("");
<input value={email} onChange={(e) => setEmail(e.target.value)} />
```

Every keystroke calls `setEmail`, so the component re-renders on every keystroke. That is fine for a small form and gives you easy live validation, input masking (phone numbers) and dependent fields. Two traps: setting `value` without `onChange` makes the field read-only (React warns), and switching an input from `undefined` to a defined value flips it from uncontrolled to controlled (use `""` as the initial value).

### Uncontrolled inputs

```tsx
<form onSubmit={(e) => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  console.log(data.get("email"));
}}>
  <input name="email" defaultValue="" />
</form>
```

No re-render per keystroke, less code, and it matches how HTML works. Inputs need a `name` attribute to appear in `FormData`. Use `defaultValue` / `defaultChecked`, not `value` / `checked`.

### Every kind of input, and how each is handled

| Input | Controlled prop | Read from event | Gotcha |
| --- | --- | --- | --- |
| `<input type="text/email/password/search/url/tel">` | `value` | `e.target.value` | Always a string, even for `type="number"` |
| `<input type="number">` | `value` | `e.target.valueAsNumber` | Empty field gives `NaN`; keep it a string in state, convert on submit |
| `<input type="checkbox">` | `checked` | `e.target.checked` | A group of checkboxes with the same `name` yields several values (`FormData.getAll`) |
| `<input type="radio">` | `checked` per radio | `e.target.value` | All radios in a group share one `name` |
| `<select>` | `value` on `<select>` | `e.target.value` | React uses `value` on the select, not `selected` on option; `multiple` needs an array |
| `<textarea>` | `value` | `e.target.value` | Content is a prop, not children |
| `<input type="file">` | not controllable | `e.target.files` | Always uncontrolled; read `File` objects, upload with `FormData` |
| `<input type="date/time">` | `value` | `e.target.value` | Value is an ISO string, `YYYY-MM-DD` |
| `<input type="range">` | `value` | `e.target.valueAsNumber` | Fires `onChange` continuously |
| `<input type="hidden">` | `value` | n/a | Not secret: users can edit it |

### Controlled vs uncontrolled: when to use which

| Question | Controlled | Uncontrolled |
| --- | --- | --- |
| Re-renders per keystroke | Yes | No |
| Live validation or formatting | Easy | Needs events or a library |
| Dependent fields (show B if A is X) | Easy | Use `watch` (RHF) or events |
| Large forms (50+ fields) | Slows down without care | Scales better |
| Works without JS (progressive enhancement) | Hard | Yes, with form actions |
| Reset | Set state | `form.reset()` |

A third style is the **semi-controlled** approach used by React Hook Form: inputs are uncontrolled and registered through refs, and you subscribe only to the values you need.

### Validation: when and where

Choose a **validation mode**, the moment errors first appear:

- **onSubmit**: show all errors after the first submit attempt. Least annoying, good default.
- **onBlur** or **onTouched**: validate when the user leaves a field (and, for `onTouched`, re-validate on each change afterwards). Best balance for most forms.
- **onChange**: validate on every keystroke. Use for password-strength meters or availability checks, not for "invalid email" while the user is still typing.
- **Server**: uniqueness (is this username taken?), authorisation, anything that needs the database.

Rule: validate on the client for speed, and **always** re-validate on the server with the same schema.

### React Hook Form + Zod

**React Hook Form (RHF)** v7 registers uncontrolled inputs and tracks them outside React state, so typing does not re-render the whole form. **Zod** (v4 is current) defines the schema and infers the TypeScript type from it with `z.infer`. The `@hookform/resolvers` package connects them.

Key RHF API:

- `useForm({ resolver, defaultValues, mode })` returns the form methods.
- `register("name")` returns `{ name, onChange, onBlur, ref }`; spread it on a native input.
- `handleSubmit(onValid, onInvalid)` runs validation and calls your function only with valid, typed data.
- `formState`: `errors`, `isSubmitting`, `isDirty`, `isValid`, `touchedFields`. It is a **proxy**: you only pay re-renders for the properties you read.
- `Controller` / `useController` wraps **controlled** third-party components (date pickers, select libraries, MUI) that do not expose a ref.
- `useFieldArray` manages dynamic lists of rows (add, remove, move).
- `watch` / `useWatch` subscribe to values; `setValue`, `reset`, `setError`, `trigger` imperatively change state.

```mermaid
flowchart LR
  A["User input"] --> B["register: refs and events"]
  B --> C["RHF internal store"]
  C --> D["handleSubmit"]
  D --> E{"Zod schema valid?"}
  E -- yes --> F["onValid(data)"]
  E -- no --> G["errors in formState"]
  G --> H["Render messages"]
```

### Form actions and useActionState (React 19)

React 19 lets you pass a function to `<form action>`. React calls it with a `FormData` object, runs it in a transition, and, for uncontrolled forms, **resets the form** after a successful action. `useActionState` wraps an action so you also get its returned state and a pending flag:

```tsx
const [state, formAction, isPending] = useActionState(action, initialState);
```

- `action(previousState, formData)` returns the next state (for example `{ errors, message }`).
- `formAction` goes on `<form action={formAction}>`.
- `isPending` is true while the action runs.

In frameworks with server functions (Next.js Server Actions, see [[nextjs-server-actions]]), the action can run on the server and the form even works before JavaScript loads (**progressive enhancement**). Related hooks `useFormStatus` and `useOptimistic` are covered in [[react-19-features]].

### Validation UX and accessibility

- Every input needs a visible `<label htmlFor>`. Placeholders are not labels.
- Mark invalid fields with `aria-invalid="true"` and link the message with `aria-describedby="email-error"`. Give the error element an id, and for submit-time summaries use `role="alert"` or move focus to the first invalid field.
- Say what is wrong and how to fix it ("Password must be at least 12 characters"), not "Invalid".
- Do not disable the submit button for invalid forms by default: users cannot discover why. Disable (or show a spinner) only while submitting, to prevent double submits.
- Use correct `type`, `autoComplete` (`email`, `current-password`, `new-password`, `one-time-code`) and `inputMode` so mobile keyboards and password managers help.
- Preserve input on error. Never clear the form because the server rejected one field.

See [[react-accessibility]] for the broader checklist.

## Example

### Example 1: signup form with React Hook Form and Zod

```tsx
// npm i react-hook-form zod @hookform/resolvers
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

// One schema: runtime validation AND the TypeScript type.
const schema = z
  .object({
    email: z.email("Enter a valid email"),            // Zod 4; in Zod 3 use z.string().email()
    password: z.string().min(12, "At least 12 characters"),
    confirm: z.string(),
    age: z.coerce.number().int().min(18, "Must be 18 or over"), // coerce: input gives a string
    terms: z.boolean().refine((v) => v, "You must accept the terms"),
  })
  .refine((d) => d.password === d.confirm, {
    path: ["confirm"],                                 // attach the error to this field
    message: "Passwords do not match",
  });

type FormValues = z.input<typeof schema>;              // input type (age is unknown before coercion)

export function SignupForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",                                 // validate on blur, then on change
    defaultValues: { email: "", password: "", confirm: "", terms: false },
  });

  async function onSubmit(values: FormValues) {
    const res = await fetch("/api/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (res.status === 409) {
      // Server-side error mapped back onto a field
      setError("email", { message: "That email is already registered" });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <label htmlFor="email">Email</label>
      <input
        id="email"
        type="email"
        autoComplete="email"
        aria-invalid={!!errors.email}
        aria-describedby="email-error"
        {...register("email")}
      />
      <p id="email-error" role="alert">{errors.email?.message}</p>

      <label htmlFor="age">Age</label>
      <input id="age" type="number" {...register("age")} />
      <p role="alert">{errors.age?.message}</p>

      <label>
        <input type="checkbox" {...register("terms")} /> I accept the terms
      </label>
      <p role="alert">{errors.terms?.message}</p>

      <button disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Sign up"}</button>
    </form>
  );
}
```

Expected behaviour: typing an invalid email and tabbing away shows "Enter a valid email" under the field; `handleSubmit` does not call `onSubmit` until every rule passes; a 409 from the server shows an error on the email field. Because the same schema file can be imported by the server route, client and server never disagree.

### Example 2: a dynamic list with useFieldArray

```tsx
import { useFieldArray, useForm } from "react-hook-form";

type Values = { items: { name: string; qty: number }[] };

export function Order() {
  const { register, control, handleSubmit } = useForm<Values>({
    defaultValues: { items: [{ name: "", qty: 1 }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });

  return (
    <form onSubmit={handleSubmit((v) => console.log(v))}>
      {fields.map((f, i) => (
        // f.id is a generated stable key; never use the index as key
        <div key={f.id}>
          <input {...register(`items.${i}.name`)} />
          <input type="number" {...register(`items.${i}.qty`, { valueAsNumber: true })} />
          <button type="button" onClick={() => remove(i)}>Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => append({ name: "", qty: 1 })}>Add item</button>
      <button>Submit</button>
    </form>
  );
}
```

Submitting two rows logs `{ items: [{ name: "pen", qty: 2 }, { name: "ink", qty: 1 }] }`.

### Example 3: React 19 form action with useActionState

```tsx
"use client";
import { useActionState } from "react";

type State = { message: string; errors?: { title?: string } };

// Could also be a Server Function ("use server") in a framework.
async function createPost(prev: State, formData: FormData): Promise<State> {
  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) {
    return { message: "", errors: { title: "Title needs 3+ characters" } };
  }
  await fetch("/api/posts", { method: "POST", body: formData });
  return { message: "Saved" };
}

export function NewPost() {
  const [state, formAction, isPending] = useActionState(createPost, { message: "" });
  return (
    <form action={formAction}>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" aria-invalid={!!state.errors?.title} />
      {state.errors?.title && <p role="alert">{state.errors.title}</p>}
      <button disabled={isPending}>{isPending ? "Saving..." : "Post"}</button>
      <p aria-live="polite">{state.message}</p>
    </form>
  );
}
```

Note: React 19 resets uncontrolled fields after a successful action. If you want the user's input to survive a validation failure, return the submitted values in state and set `defaultValue={state.values?.title}`.

## Comparing the approaches

| Approach | Re-renders | Validation | Best for | Weakness |
| --- | --- | --- | --- | --- |
| Plain `useState` per field | Every keystroke | Hand-written | 1 to 5 fields | Boilerplate grows fast |
| One `useState` object + generic handler | Every keystroke | Hand-written | Small to medium forms | Still re-renders all |
| `FormData` + `onSubmit` | None | On submit | Simple, uncontrolled | No live feedback |
| React 19 `action` + `useActionState` | Minimal | Server or action function | Server-first apps, progressive enhancement | Less built-in client UX |
| React Hook Form + Zod | Minimal | Schema-driven | Most production forms | Learning `Controller` for custom components |
| TanStack Form | Fine-grained | Adapter-based | Strong typing, framework-agnostic | Newer, smaller ecosystem |
| Formik | Every change by default | Yup/Zod | Legacy codebases | Slower, less actively developed |

## Pitfalls

- **Value without onChange.** A controlled `value` with no handler is read-only. Use `defaultValue` for uncontrolled, or add `onChange`.
- **`undefined` to defined.** Starting with `useState()` (undefined) and later setting a string triggers the controlled/uncontrolled warning. Initialise with `""`, `0` or `false`.
- **Forgetting `e.preventDefault()`.** With `onSubmit`, the browser reloads the page unless you prevent the default (not needed with `action` or RHF `handleSubmit`).
- **Numbers are strings.** `<input type="number">` still yields a string in `e.target.value`; use `valueAsNumber` or `z.coerce.number()`, and handle empty input.
- **Using `watch()` at the top level.** It re-renders the whole form on every change. Prefer `useWatch` in a child component or read values only on submit.
- **Index as key in dynamic lists.** Removing a row mixes up input state. Use the `id` from `useFieldArray` or your own stable ids.
- **Client-only validation.** Anyone can call your API directly. Re-validate on the server and return field-level errors.
- **Disabling submit as validation feedback.** Users cannot tell why they are blocked. Show errors, keep the button enabled, disable it only while pending.
- **Clearing the form on server error.** Return and re-display the submitted values.

> **Note:** `type="hidden"` fields, `disabled` inputs and client-side `required` attributes are not security. Disabled inputs are also excluded from `FormData` and from RHF values unless you opt in (use `readOnly` when you still want the value submitted).

## Revision questions

<details>
<summary>What is the difference between a controlled and an uncontrolled input, and when would you pick each?</summary>

A controlled input gets its `value` from React state and updates it in `onChange`, so React is the source of truth and you can validate, format or derive other fields on each keystroke. An uncontrolled input keeps its value in the DOM; you read it via a ref or `FormData` and seed it with `defaultValue`. Pick controlled for live formatting or dependent fields in small forms; pick uncontrolled (or React Hook Form) for large forms, simple submits, file inputs and progressive enhancement.

</details>

<details>
<summary>Why is React Hook Form faster than a naive controlled form?</summary>

It registers inputs through refs and stores values outside React state, so typing does not call `setState` and does not re-render the form component. `formState` is a proxy that only subscribes to the properties you actually read, and `useWatch` isolates subscriptions to child components. A naive controlled form re-renders the whole component on every keystroke.

</details>

<details>
<summary>How do you share validation between the client and the server?</summary>

Define a schema (for example with Zod) in a shared module. On the client, plug it into the form through a resolver (`zodResolver`) for instant feedback. On the server, call `schema.safeParse(body)` and return field errors. Infer the TypeScript type with `z.infer` so the form values, the API payload and the validation rules all come from one definition.

</details>

<details>
<summary>What does useActionState return and how does it differ from useState plus onSubmit?</summary>

It returns `[state, formAction, isPending]`. You pass `formAction` to `<form action>`; React calls your action with `(previousState, formData)` inside a transition, sets the returned value as `state`, and exposes `isPending` while it runs. Compared with `onSubmit` plus `useState`, it removes manual `preventDefault`, loading and error state wiring, serialises successive submissions, resets uncontrolled fields on success, and in frameworks with server functions it works before hydration.

</details>

<details>
<summary>How do you make form validation errors accessible?</summary>

Associate each input with a real `<label>`, set `aria-invalid="true"` on invalid inputs, link the message with `aria-describedby`, and announce errors using `role="alert"` or an `aria-live` region. On a failed submit, move focus to the first invalid field or to an error summary. Messages should say how to fix the problem and must not rely on colour alone.

</details>

<details>
<summary>Why shouldn't you use the array index as the key for rows in a dynamic form?</summary>

Keys let React match elements across renders. If you remove row 1 of 3, rows with index keys shift, so React reuses the DOM and input state of the wrong row and the user sees values jump. Use a stable id (RHF's `field.id` from `useFieldArray`, or a generated id stored with each row).

</details>

## Related

- [[react-state]] for `useState` basics and lifting state
- [[react-refs]] for how uncontrolled inputs and DOM refs work
- [[react-19-features]] for `useFormStatus`, `useOptimistic` and Actions in detail
- [[nextjs-server-actions]] for server-side form handling
- [[react-typescript]] for typing form events and generic form components
- [[react-accessibility]] for labels, focus management and ARIA
- [[data-fetching-tanstack-query]] for mutations that submit form data
