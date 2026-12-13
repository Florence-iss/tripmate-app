import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';
import type { TransportMode, TravelStyle } from '../types';

/** The planner's choices, shared by the planner and Settings (in the ☰ menu) so both look and read the same. */
export const STYLES: { value: TravelStyle; label: string }[] = [
  { value: 'BUDGET', label: 'Budget' },
  { value: 'MIDRANGE', label: 'Mid-range' },
  { value: 'COMFORT', label: 'Comfort' },
];

export const TRANSPORTS: { value: TransportMode; label: string }[] = [
  { value: 'TRANSIT', label: 'Public transport' },
  { value: 'TAXI', label: 'Taxi' },
  { value: 'CAR_WITH_DRIVER', label: 'Car + driver' },
  { value: 'SELF_DRIVE', label: 'Self-drive' },
];

export const MIN_TRAVELLERS = 1;
export const MAX_TRAVELLERS = 12;

/** − 2 + buttons for the number of travellers (1–12). */
export function TravellersStepper(props: { value: number; onChange: (value: number) => void }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Travellers</Text>
      <View style={styles.stepper}>
        <Pressable
          style={[styles.stepButton, props.value <= MIN_TRAVELLERS && styles.disabled]}
          onPress={() => props.onChange(Math.max(MIN_TRAVELLERS, props.value - 1))}
          disabled={props.value <= MIN_TRAVELLERS}
          accessibilityLabel="Fewer travellers"
        >
          <Text style={styles.stepButtonText}>−</Text>
        </Pressable>
        <Text style={styles.stepValue}>{props.value}</Text>
        <Pressable
          style={[styles.stepButton, props.value >= MAX_TRAVELLERS && styles.disabled]}
          onPress={() => props.onChange(Math.min(MAX_TRAVELLERS, props.value + 1))}
          disabled={props.value >= MAX_TRAVELLERS}
          accessibilityLabel="More travellers"
        >
          <Text style={styles.stepButtonText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** A row of pick-one buttons, e.g. Budget / Mid-range / Comfort. */
export function Choice<T extends string>(props: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={props.label}>
        {props.options.map((option) => {
          const selected = option.value === props.value;
          return (
            <Pressable
              key={option.value}
              style={[styles.choice, selected && styles.choiceSelected]}
              onPress={() => props.onChange(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
            >
              <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 12 },
  label: { fontSize: 13, color: '#555', marginBottom: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D5D9DE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButtonText: { fontSize: 22, color: '#0B3B5B' },
  stepValue: { fontSize: 18, fontWeight: '600', minWidth: 24, textAlign: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D5D9DE',
    backgroundColor: '#fff',
  },
  choiceSelected: { backgroundColor: colors.button, borderColor: colors.button },
  choiceText: { fontSize: 14, color: '#333' },
  choiceTextSelected: { color: colors.buttonText, fontWeight: '700' },
  disabled: { opacity: 0.4 },
});
