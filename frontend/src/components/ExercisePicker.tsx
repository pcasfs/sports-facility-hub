import type { Exercise } from '../api/types';

interface Props {
  exercises: Exercise[];
  selected: number[];
  onChange: (selected: number[]) => void;
}

// 관심 운동 종목 여러 개 고르기
export function ExercisePicker({ exercises, selected, onChange }: Props) {
  function toggle(exerciseId: number) {
    onChange(
      selected.includes(exerciseId) ? selected.filter((id) => id !== exerciseId) : [...selected, exerciseId],
    );
  }

  return (
    <div className="chip-group">
      {exercises.map((exercise) => (
        <label key={exercise.exerciseId} className={selected.includes(exercise.exerciseId) ? 'chip checked' : 'chip'}>
          <input
            type="checkbox"
            checked={selected.includes(exercise.exerciseId)}
            onChange={() => toggle(exercise.exerciseId)}
          />
          {exercise.exerciseName}
        </label>
      ))}
    </div>
  );
}
