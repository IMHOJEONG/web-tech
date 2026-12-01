---
title: React 19 API Changes
impact: MEDIUM
impactDescription: cleaner component definitions and context usage
tags: react19, refs, context, hooks
---

## React 19 API Changes

> **⚠️ React 19+ only.** Skip this if you're on React 18 or earlier.

In React 19, a function component can accept `ref` as a prop without a `forwardRef` wrapper.
Both `useContext(Context)` and `use(Context)` read context; keep existing `useContext` calls unless there is a reason to change them.

**Incorrect (forwardRef in React 19):**

```tsx
const ComposerInput = forwardRef<TextInput, Props>((props, ref) => {
  return <TextInput ref={ref} {...props} />;
});
```

**Correct (ref as a regular prop):**

```tsx
function ComposerInput({
  ref,
  ...props
}: Props & { ref?: React.Ref<TextInput> }) {
  return <TextInput ref={ref} {...props} />;
}
```

**Unconditional context read with the Hook:**

```tsx
const value = useContext(MyContext);
```

**Alternative context read with `use`:**

```tsx
const value = use(MyContext);
```

`use(Context)` can run in conditionals or loops inside a component or Hook.
Call `useContext(Context)` at the top level. See [React `use`](https://react.dev/reference/react/use#use-context) and [React `useContext`](https://react.dev/reference/react/useContext).
