import React, { useState } from 'react';
import { BookOpen, Radio, Compass, Award, X, ScrollText } from 'lucide-react';

const TOUR_STEPS = [
  {
    icon: BookOpen,
    title: 'القرآن الكريم والمشغل',
    description: 'استمع لـ 18 قارئاً من أشهر قراء العالم الإسلامي مع القراءة والتفسير الميسّر.',
  },
  {
    icon: ScrollText,
    title: 'الأربعون النووية',
    description: 'اقرأ أحاديث الإمام النووي بتصميم هادئ ومريح مع متابعة ما أتممت قراءته.',
  },
  {
    icon: Radio,
    title: 'إذاعة القرآن الكريم',
    description: 'بث مباشر متواصل لإذاعتي القاهرة ومكة المكرمة بتصميم نقي بدون تشتيت.',
  },
  {
    icon: Compass,
    title: 'مواقيت الصلاة والقبلة',
    description: 'مواقيت دقيقة حسب موقعك مع بوصلة قبلة متطورة وميزان توازن للهاتف.',
  },
  {
    icon: Award,
    title: 'متابعة الإنجازات',
    description: 'حلقات تقدّم واضحة لمتابعة حفظ السور وقراءة الأحاديث والأوسمة.',
  },
];

export default function OnboardingTour({ onComplete }) {
  const [currentStep, setCurrentStep] = useState(0);

  const handleNext = () => {
    if (currentStep < TOUR_STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      onComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) setCurrentStep((prev) => prev - 1);
  };

  const step = TOUR_STEPS[currentStep];
  const Icon = step.icon;

  return (
    <div className="tr26-overlay">
      <div className="tr26-modal" role="dialog" aria-modal="true">
        <button type="button" className="tr26-close" onClick={onComplete} aria-label="إغلاق">
          <X size={18} />
        </button>

        <div className="tr26-body">
          <div className="tr26-icon-box">
            <Icon size={32} strokeWidth={1.6} />
          </div>
          <h2>{step.title}</h2>
          <p>{step.description}</p>
        </div>

        <div className="tr26-dots" aria-hidden="true">
          {TOUR_STEPS.map((_, i) => (
            <span key={i} className={`tr26-dot ${i === currentStep ? 'active' : ''}`} />
          ))}
        </div>

        <div className="tr26-actions">
          <button type="button" className="tr26-btn secondary" onClick={handlePrev} disabled={currentStep === 0}>
            السابق
          </button>
          <button type="button" className="tr26-btn primary" onClick={handleNext}>
            {currentStep === TOUR_STEPS.length - 1 ? 'ابدأ الآن' : 'التالي'}
          </button>
        </div>
      </div>
    </div>
  );
}
