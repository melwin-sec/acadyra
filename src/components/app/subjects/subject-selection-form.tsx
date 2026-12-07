"use client";

import { useActionState, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { SubjectSelectionState } from "@/app/actions/subjects";
import {
  describeRequirement,
  isGroupComplete,
  type SelectionGroup,
  type SelectionMap,
  type SelectionOption,
} from "@/lib/academic/selection-rules";

const initialState: SubjectSelectionState = {};

function initialSelection(
  groups: readonly SelectionGroup[],
  selected: SelectionMap,
): SelectionMap {
  const next: SelectionMap = {};
  for (const group of groups) {
    const optionIds = new Set(group.options.map((option) => option.subjectId));
    next[group.id] = (selected[group.id] ?? []).filter((id) => optionIds.has(id));
  }
  return next;
}

function GroupCard({
  group,
  selected,
  onToggle,
  disabled,
}: {
  group: SelectionGroup;
  selected: readonly string[];
  onToggle: (subjectId: string, checked: boolean) => void;
  disabled: boolean;
}) {
  const single = group.maximumSelections === 1;
  const required = group.minimumSelections > 0;
  const count = selected.length;
  const complete = isGroupComplete(group, count);
  const inputType = single && required ? "radio" : "checkbox";

  return (
    <Card>
      <CardHeader className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-semibold text-brand-navy">
              {group.name}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {describeRequirement(group)}
              {group.code ? ` · ${group.code}` : ""}
            </p>
          </div>
          <Badge variant="neutral">
            {group.unresolved
              ? "Unresolved"
              : `${count} of ${group.maximumSelections} selected`}
          </Badge>
        </div>
        {group.kind === "OPTIONAL" && !group.unresolved ? (
          <p className="mt-2 text-xs leading-5 text-muted">
            The KTU catalogue does not fix a required count for this slot; select
            only the subjects you take.
          </p>
        ) : null}
      </CardHeader>
      <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
        {group.unresolved ? (
          <p role="status" className="text-sm leading-6 text-muted">
            The KTU catalogue lists course areas for this slot, not course codes,
            so it cannot be offered as subjects yet. Nothing needs to be selected
            here.
          </p>
        ) : (
          <fieldset disabled={disabled}>
            <legend className="sr-only">{group.name}</legend>
            <ul className="grid gap-2 sm:grid-cols-2">
              {group.options.map((option: SelectionOption) => {
                const checked = selected.includes(option.subjectId);
                return (
                  <li key={option.subjectId}>
                    <label
                      className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radius-button)] border p-3 text-sm ${
                        checked
                          ? "border-brand-indigo bg-brand-indigo/10"
                          : "border-border bg-surface"
                      }`}
                    >
                      <input
                        type={inputType}
                        name={`group:${group.id}`}
                        value={option.subjectId}
                        checked={checked}
                        onChange={(event) =>
                          onToggle(option.subjectId, event.target.checked)
                        }
                        className="mt-0.5 size-4 accent-brand-indigo"
                      />
                      <span className="min-w-0">
                        <span className="block break-words font-medium text-brand-navy">
                          {option.name}
                        </span>
                        <span className="mt-0.5 block break-all font-mono text-xs text-muted">
                          {option.code}
                        </span>
                        {option.provisional ? (
                          <span className="mt-1 block text-xs text-muted">
                            Provisional catalogue entry
                          </span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        )}
        {!group.unresolved && !complete ? (
          <p role="status" className="mt-3 text-sm text-danger">
            {required
              ? `${group.name}: ${describeRequirement(group)}.`
              : `Too many subjects selected for ${group.name}.`}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function SubjectSelectionForm({
  semester,
  fixedSubjects,
  groups,
  selected,
  mode,
  action,
}: {
  semester: number;
  fixedSubjects: readonly SelectionOption[];
  groups: readonly SelectionGroup[];
  selected: SelectionMap;
  mode: "onboarding" | "manage";
  action: (
    state: SubjectSelectionState,
    formData: FormData,
  ) => Promise<SubjectSelectionState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [selections, setSelections] = useState<SelectionMap>(() =>
    initialSelection(groups, selected),
  );

  const incomplete = groups.some(
    (group) =>
      !group.unresolved &&
      !isGroupComplete(group, (selections[group.id] ?? []).length),
  );

  function toggle(group: SelectionGroup, subjectId: string, checked: boolean) {
    setSelections((current) => {
      const existing = current[group.id] ?? [];
      if (group.maximumSelections === 1) {
        return { ...current, [group.id]: checked ? [subjectId] : [] };
      }
      const without = existing.filter((id) => id !== subjectId);
      if (!checked) return { ...current, [group.id]: without };
      if (without.length >= group.maximumSelections) {
        return { ...current, [group.id]: without };
      }
      return { ...current, [group.id]: [...without, subjectId] };
    });
  }

  return (
    <form action={formAction} className="space-y-5" aria-busy={pending}>
      <input type="hidden" name="semester" value={semester} />

      {state.error ? (
        <p role="alert" className="rounded-lg bg-danger/5 p-3 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.success && mode === "manage" ? (
        <p role="status" className="text-sm text-brand-navy">
          Subject selections saved.
        </p>
      ) : null}

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-brand-navy">
              Automatically assigned
            </h2>
            <Badge variant="neutral">Fixed subjects</Badge>
          </div>
          <p className="mt-1 text-sm leading-6 text-muted">
            These CSE semester {semester} subjects are added for every student and
            cannot be removed.
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
          {fixedSubjects.length === 0 ? (
            <p className="text-sm text-muted">No fixed subjects are listed.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {fixedSubjects.map((subject) => (
                <li
                  key={subject.subjectId}
                  className="rounded-[var(--radius-button)] bg-surface-muted p-3 text-sm"
                >
                  <span className="block break-words font-medium text-brand-navy">
                    {subject.name}
                  </span>
                  <span className="mt-0.5 block break-all font-mono text-xs text-muted">
                    {subject.code}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {groups.map((group) => (
        <GroupCard
          key={group.id}
          group={group}
          selected={selections[group.id] ?? []}
          onToggle={(subjectId, checked) => toggle(group, subjectId, checked)}
          disabled={pending}
        />
      ))}


      {incomplete ? (
        <p role="status" className="text-sm text-danger">
          Complete every required group before saving.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || incomplete} className="min-h-11">
          {pending
            ? "Saving…"
            : mode === "onboarding"
              ? "Save subjects and continue"
              : "Save subject changes"}
        </Button>
        <p className="text-sm text-muted">
          Selecting a different elective keeps your earlier attendance history.
        </p>
      </div>
    </form>
  );
}
