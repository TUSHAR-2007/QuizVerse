export function fallbackQuestions(subject) {
  const pool = {
    Accounting: [
      {
        question:
          "Which accounting principle states that revenues and expenses should be recorded in the period they occur?",
        options: [
          "Cash Basis Principle",
          "Accrual Principle",
          "Matching Principle",
          "Revenue Recognition Principle",
        ],
        correct: 2,
      },
      {
        question: "A debit entry in accounts payable means:",
        options: [
          "An increase in liability",
          "A decrease in liability",
          "An increase in asset",
          "A decrease in asset",
        ],
        correct: 1,
      },
      {
        question: "The accounting equation is:",
        options: [
          "Assets = Liabilities − Owner's Equity",
          "Assets = Liabilities + Owner's Equity",
          "Liabilities = Assets + Owner's Equity",
          "Equity = Assets + Liabilities",
        ],
        correct: 1,
      },
      {
        question: "Depreciation is recorded to:",
        options: [
          "Increase asset value",
          "Spread asset cost over useful life",
          "Increase profit",
          "Reduce liability",
        ],
        correct: 1,
      },
      {
        question: "Goodwill is a type of:",
        options: ["Tangible Asset", "Current Liability", "Intangible Asset", "Revenue"],
        correct: 2,
      },
    ],
    "Business Studies": [
      {
        question:
          "Which management function involves setting goals and deciding how to achieve them?",
        options: ["Organizing", "Planning", "Controlling", "Staffing"],
        correct: 1,
      },
      {
        question: "The 4 Ps of marketing are:",
        options: [
          "Price, Product, Place, Promotion",
          "People, Price, Process, Profit",
          "Product, Profit, Place, People",
          "Price, Profit, Plan, Promotion",
        ],
        correct: 0,
      },
      {
        question: "Which type of organization has no legal identity separate from its owners?",
        options: ["Public Company", "Private Limited", "Sole Proprietorship", "Co-operative"],
        correct: 2,
      },
      {
        question: "MBO stands for:",
        options: [
          "Management by Operations",
          "Management by Objectives",
          "Marketing by Objectives",
          "Money by Operations",
        ],
        correct: 1,
      },
      {
        question: "Which leadership style gives employees maximum freedom?",
        options: ["Autocratic", "Democratic", "Laissez-faire", "Transactional"],
        correct: 2,
      },
    ],
    Economics: [
      {
        question: "Law of demand states that as price increases, demand:",
        options: ["Increases", "Remains same", "Decreases", "Fluctuates"],
        correct: 2,
      },
      {
        question: "GDP stands for:",
        options: [
          "Gross Domestic Product",
          "General Development Price",
          "Gross Dollar Profit",
          "General Domestic Profit",
        ],
        correct: 0,
      },
      {
        question: "Which market has only one seller?",
        options: ["Oligopoly", "Monopoly", "Perfect Competition", "Duopoly"],
        correct: 1,
      },
      {
        question: "Inflation means:",
        options: [
          "Decrease in price level",
          "Increase in general price level",
          "Increase in GDP",
          "Decrease in employment",
        ],
        correct: 1,
      },
      {
        question: "Fiscal policy is controlled by:",
        options: ["Central Bank", "Commercial Banks", "Government", "Private Sector"],
        correct: 2,
      },
    ],
    Programming: [
      {
        question: "Which data structure operates on LIFO principle?",
        options: ["Queue", "Stack", "Array", "Tree"],
        correct: 1,
      },
      {
        question: "What does OOP stand for?",
        options: [
          "Object Oriented Programming",
          "Open Object Protocol",
          "Object Output Process",
          "Ordered Object Programming",
        ],
        correct: 0,
      },
      {
        question: "A loop that never terminates is called:",
        options: ["Nested Loop", "For Loop", "Infinite Loop", "While Loop"],
        correct: 2,
      },
      {
        question: "Which symbol is used for single-line comments in Python?",
        options: ["//", "/* */", "#", "--"],
        correct: 2,
      },
      {
        question: "What is the time complexity of binary search?",
        options: ["O(n)", "O(n²)", "O(log n)", "O(1)"],
        correct: 2,
      },
    ],
    Mathematics: [
      {
        question: "What is the derivative of sin(x)?",
        options: ["-cos(x)", "cos(x)", "tan(x)", "-sin(x)"],
        correct: 1,
      },
      { question: "The value of √(144) is:", options: ["11", "12", "13", "14"], correct: 1 },
      {
        question: "Which of the following is a prime number?",
        options: ["9", "15", "17", "21"],
        correct: 2,
      },
      {
        question: "The sum of angles in a triangle is:",
        options: ["90°", "180°", "270°", "360°"],
        correct: 1,
      },
      { question: "log₁₀(1000) = ?", options: ["2", "3", "4", "10"], correct: 1 },
    ],
  };

  // Return subject-specific questions or generic fallback
  const questions = pool[subject] || [
    {
      question: `What is a fundamental concept in ${subject}?`,
      options: ["Option A", "Option B", "Option C", "Option D"],
      correct: 0,
    },
    {
      question: `Which of the following is related to ${subject}?`,
      options: ["Concept X", "Concept Y", "Concept Z", "None"],
      correct: 1,
    },
    {
      question: `${subject} is primarily studied in which field?`,
      options: ["Arts", "Science", "Commerce", "All fields"],
      correct: 3,
    },
    {
      question: `A basic principle in ${subject} involves:`,
      options: ["Analysis", "Synthesis", "Application", "All of the above"],
      correct: 3,
    },
    {
      question: `Advanced topics in ${subject} include:`,
      options: ["Theory", "Practice", "Research", "All of the above"],
      correct: 3,
    },
  ];

  return questions.slice(0, 5);
}
