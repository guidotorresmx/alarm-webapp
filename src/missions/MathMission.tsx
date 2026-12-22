import React, { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { MathMissionConfig } from '../types/alarm';

interface Props {
  config: MathMissionConfig;
  onComplete: () => void;
}

interface Problem {
  prompt: string;
  answer: number;
}

function generateProblem(difficulty: MathMissionConfig['difficulty']): Problem {
  const rand = (min: number, max: number) =>
    Math.floor(Math.random() * (max - min + 1)) + min;

  if (difficulty === 'easy') {
    const a = rand(4, 19);
    const b = rand(3, 15);
    return { prompt: `${a} + ${b}`, answer: a + b };
  }
  if (difficulty === 'medium') {
    const a = rand(12, 48);
    const b = rand(11, 39);
    const c = rand(2, 9);
    return { prompt: `${a} + ${b} − ${c}`, answer: a + b - c };
  }
  const a = rand(6, 15);
  const b = rand(4, 12);
  const c = rand(10, 45);
  return { prompt: `(${a} × ${b}) + ${c}`, answer: a * b + c };
}

export const MathMission: React.FC<Props> = ({ config, onComplete }) => {
  const problems = useMemo(
    () =>
      Array.from({ length: config.problemCount }, () =>
        generateProblem(config.difficulty)
      ),
    [config.difficulty, config.problemCount]
  );

  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);

  const current = problems[index];

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (Number(input.trim()) === current.answer) {
      setError(false);
      setInput('');
      if (index + 1 >= problems.length) {
        onComplete();
      } else {
        setIndex(index + 1);
      }
    } else {
      setError(true);
      setInput('');
    }
  };

  return (
    <div className="mission-box">
      <div className="mission-badge-pill">
        <Calculator size={16} />
        Math Mission ({index + 1} / {problems.length})
      </div>
      <div className="math-equation">{current.prompt} = ?</div>
      <form onSubmit={handleSubmit} className="math-form">
        <input
          type="number"
          inputMode="numeric"
          className={`math-input ${error ? 'input-error' : ''}`}
          value={input}
          onChange={(e) => {
            setError(false);
            setInput(e.target.value);
          }}
          placeholder="Answer"
          autoFocus
        />
        <button type="submit" className="primary-btn">
          Check
        </button>
      </form>
      {error && <p className="error-text">Incorrect — try again!</p>}
    </div>
  );
};
