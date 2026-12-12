'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Bot, Check, LineChart, LucideIcon } from 'lucide-react';

export type SelectedAuthRole = 'copier' | 'trader';

interface RoleOption {
  id: SelectedAuthRole;
  label: string;
  badge: string;
  description: string;
  Icon: LucideIcon;
}

const roles: RoleOption[] = [
  {
    id: 'copier',
    label: 'Copier',
    badge: '$10/mo agent',
    description: 'Follow verified leaders automatically.',
    Icon: Bot,
  },
  {
    id: 'trader',
    label: 'Leader',
    badge: 'Keep 90%',
    description: 'Share your MT5 strategy & earn.',
    Icon: LineChart,
  },
];

export default function RoleSelector({
  onSelect,
  selectedRole,
}: {
  onSelect: (role: SelectedAuthRole) => void;
  selectedRole: SelectedAuthRole;
}) {
  return (
    <fieldset className="mb-5">
      <legend className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#5E6761]">
        Choose your account type
      </legend>
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
        {roles.map(({ badge, description, Icon, id, label }) => {
          const selected = selectedRole === id;

          return (
            <motion.button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              onClick={() => onSelect(id)}
              className={`relative flex min-h-[108px] flex-col justify-between rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] cursor-pointer ${
                selected
                  ? 'border-[#0B5B37] bg-[#E3F1E8]/55 shadow-xs'
                  : 'border-[#E6E2D8] bg-[#FAF7F0]/60 hover:border-[#C8C2B3] hover:bg-white'
              }`}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span
                  className={`flex size-8 items-center justify-center rounded-xl transition-colors ${
                    selected
                      ? 'bg-[#0B5B37] text-[#F7C948]'
                      : 'bg-white text-[#111614] border border-[#E6E2D8]'
                  }`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <span
                  aria-hidden="true"
                  className={`flex size-5 items-center justify-center rounded-full border transition-colors ${
                    selected
                      ? 'border-[#0B5B37] bg-[#0B5B37] text-white'
                      : 'border-[#D5CFC2] bg-white'
                  }`}
                >
                  {selected && <Check className="size-3 stroke-[3]" />}
                </span>
              </span>

              <span className="mt-2.5">
                <span className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold text-[#111614]">
                    {label}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                      selected
                        ? 'bg-[#F7C948] text-[#111614]'
                        : 'bg-[#ECE7DA] text-[#525B56]'
                    }`}
                  >
                    {badge}
                  </span>
                </span>
                <span className="mt-1 block text-[11px] leading-snug text-[#525B56]">
                  {description}
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </fieldset>
  );
}
