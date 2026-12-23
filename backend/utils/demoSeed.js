const DietPlan = require('../models/DietPlan');
const ExercisePlan = require('../models/ExercisePlan');
const HealthRecord = require('../models/HealthRecord');
const Reminder = require('../models/Reminder');
const Chat = require('../models/Chat');
const User = require('../models/User');
const { calculateNextScheduled } = require('../cron/reminderCron');

const DEMO_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const DEMO_PROFILE = {
  name: 'NutriFit Demo User',
  mobile: '+91 9876543210',
  healthProfile: {
    age: 24,
    gender: 'male',
    weight: 72,
    height: 175,
    healthConditions: ['none'],
    fitnessGoal: 'muscle_gain',
    budget: 'medium',
    lifestyle: 'moderately_active',
    dietaryRestrictions: ['vegetarian'],
    targetWeight: 70
  },
  preferences: {
    notifications: {
      email: false,
      push: true
    },
    units: 'metric'
  }
};

function sumDayTotals(day) {
  const meals = [
    day.breakfast,
    day.midMorningSnack,
    day.lunch,
    day.eveningSnack,
    day.dinner
  ].filter(Boolean);

  return {
    totalCalories: meals.reduce((sum, m) => sum + (m.calories || 0), 0),
    totalProtein: meals.reduce((sum, m) => sum + (m.protein || 0), 0),
    totalCarbs: meals.reduce((sum, m) => sum + (m.carbs || 0), 0),
    totalFat: meals.reduce((sum, m) => sum + (m.fat || 0), 0)
  };
}

function buildMeal({ name, description, calories, protein, carbs, fat, fiber, ingredients, instructions, estimatedTime, difficulty = 'easy', tags = ['vegetarian'] }) {
  return { name, description, calories, protein, carbs, fat, fiber, ingredients, instructions, estimatedTime, difficulty, tags };
}

function buildDietPlan(userId, targetCalories) {
  const days = [
    {
      day: '1',
      breakfast: buildMeal({
        name: 'Paneer Bhurji & Multigrain Toast',
        description: 'Spiced scrambled cottage cheese with spinach, tomatoes, and toasted multigrain bread.',
        calories: 560, protein: 32, carbs: 46, fat: 26, fiber: 7, estimatedTime: 15,
        ingredients: ['150g low-fat paneer', '2 slices multigrain bread', '1 cup spinach', '1 tomato', '1 tsp olive oil', 'Turmeric & cumin'],
        instructions: ['Saute onion, tomato, and spices in olive oil.', 'Add crumbled paneer and spinach, cook 4 minutes.', 'Serve warm with toasted multigrain bread.'],
        tags: ['vegetarian', 'high-protein', 'indian']
      }),
      midMorningSnack: buildMeal({
        name: 'Greek Yogurt & Berry Crunch',
        description: 'Thick Greek yogurt topped with mixed berries, chia seeds, and roasted almonds.',
        calories: 320, protein: 22, carbs: 28, fat: 13, fiber: 6, estimatedTime: 5,
        ingredients: ['200g plain Greek yogurt', '80g mixed berries', '1 tbsp chia seeds', '15g almonds'],
        instructions: ['Spoon yogurt into a bowl.', 'Top with berries, chia seeds, and chopped almonds.'],
        tags: ['vegetarian', 'high-protein', 'quick']
      }),
      lunch: buildMeal({
        name: 'Chickpea & Quinoa Power Bowl',
        description: 'Protein-rich Mediterranean bowl with roasted chickpeas, quinoa, cucumber, and tahini drizzle.',
        calories: 690, protein: 28, carbs: 86, fat: 25, fiber: 14, estimatedTime: 25,
        ingredients: ['1 cup cooked quinoa', '1 cup boiled chickpeas', '1 cucumber', '100g cherry tomatoes', '2 tbsp tahini', 'Lemon juice'],
        instructions: ['Toss chickpeas with paprika and roast 12 minutes.', 'Layer quinoa, veggies, and chickpeas.', 'Drizzle with lemon-tahini dressing.'],
        tags: ['vegetarian', 'vegan', 'high-fiber']
      }),
      eveningSnack: buildMeal({
        name: 'Peanut Butter Banana Smoothie',
        description: 'Creamy post-workout recovery shake with oats, banana, and natural peanut butter.',
        calories: 440, protein: 20, carbs: 54, fat: 17, fiber: 6, estimatedTime: 5,
        ingredients: ['1 ripe banana', '250ml milk or soy milk', '2 tbsp peanut butter', '30g rolled oats', 'Pinch of cinnamon'],
        instructions: ['Add all ingredients to a blender.', 'Blend until smooth and serve chilled.'],
        tags: ['vegetarian', 'post-workout']
      }),
      dinner: buildMeal({
        name: 'Palak Paneer with Brown Rice',
        description: 'Classic iron-rich spinach gravy with grilled paneer cubes, steamed brown rice, and kachumber salad.',
        calories: 640, protein: 34, carbs: 64, fat: 27, fiber: 9, estimatedTime: 30, difficulty: 'medium',
        ingredients: ['150g paneer', '2 cups spinach puree', '1 cup cooked brown rice', '1 onion & garlic', '1 tsp ghee', 'Mixed salad'],
        instructions: ['Simmer onion, ginger-garlic, and pureed spinach.', 'Fold in lightly seared paneer cubes.', 'Serve hot with brown rice and cucumber salad.'],
        tags: ['vegetarian', 'indian', 'high-protein']
      })
    },
    {
      day: '2',
      breakfast: buildMeal({
        name: 'Moong Dal Chilla with Mint Chutney',
        description: 'Savory lentil crepes stuffed with grated paneer and fresh herbs.',
        calories: 510, protein: 30, carbs: 58, fat: 16, fiber: 10, estimatedTime: 20,
        ingredients: ['1 cup soaked yellow moong dal', '80g grated paneer', '1 green chili', 'Coriander leaves', 'Mint chutney'],
        instructions: ['Blend soaked dal with ginger and chili into a smooth batter.', 'Cook crisp crepes on a non-stick pan.', 'Stuff with spiced paneer and serve with mint chutney.'],
        tags: ['vegetarian', 'indian', 'high-protein']
      }),
      midMorningSnack: buildMeal({
        name: 'Roasted Makhana & Apple',
        description: 'Lightly spiced crunchy fox nuts paired with a crisp green apple.',
        calories: 280, protein: 8, carbs: 42, fat: 9, fiber: 6, estimatedTime: 10,
        ingredients: ['40g roasted makhana', '1 tsp ghee', '1 medium apple', 'Black pepper & chaat masala'],
        instructions: ['Dry-roast makhana with ghee and mild spices.', 'Enjoy alongside sliced apple.'],
        tags: ['vegetarian', 'indian', 'snack']
      }),
      lunch: buildMeal({
        name: 'Rajma Masala, Jeera Rice & Curd',
        description: 'Comforting kidney bean curry with cumin basmati rice and probiotic curd.',
        calories: 720, protein: 28, carbs: 108, fat: 18, fiber: 15, estimatedTime: 35, difficulty: 'medium',
        ingredients: ['1.5 cups cooked rajma', '1 cup cooked basmati rice', '100g curd', 'Tomato-onion gravy', 'Cumin seeds'],
        instructions: ['Simmer kidney beans in spiced tomato-onion masala.', 'Serve with steamed jeera rice and a bowl of curd.'],
        tags: ['vegetarian', 'indian', 'balanced']
      }),
      eveningSnack: buildMeal({
        name: 'Cottage Cheese & Sprouts Chaat',
        description: 'Refreshing sprouted moong salad tossed with paneer, pomegranate, and lime.',
        calories: 340, protein: 22, carbs: 36, fat: 11, fiber: 8, estimatedTime: 10,
        ingredients: ['1 cup steamed moong sprouts', '75g diced paneer', '2 tbsp pomegranate', 'Cucumber & tomato', 'Lemon juice'],
        instructions: ['Combine sprouts, paneer, and chopped veggies.', 'Season with lime juice and roasted cumin powder.'],
        tags: ['vegetarian', 'high-protein']
      }),
      dinner: buildMeal({
        name: 'Tofu & Broccoli Stir-Fry with Soba Noodles',
        description: 'Crispy sesame tofu tossed with crisp greens and whole-wheat noodles.',
        calories: 630, protein: 32, carbs: 72, fat: 22, fiber: 9, estimatedTime: 25,
        ingredients: ['180g firm tofu', '1.5 cups broccoli florets', '90g whole-wheat noodles', '1 tbsp sesame oil', 'Low-sodium soy sauce'],
        instructions: ['Pan-sear cubed tofu until golden.', 'Stir-fry broccoli and bell peppers with garlic.', 'Toss with cooked noodles and soy-sesame sauce.'],
        tags: ['vegetarian', 'vegan', 'high-protein']
      })
    },
    {
      day: '3',
      breakfast: buildMeal({
        name: 'High-Protein Overnight Oats',
        description: 'Creamy oats soaked overnight with chia seeds, Greek yogurt, walnuts, and sliced mango.',
        calories: 540, protein: 26, carbs: 66, fat: 19, fiber: 10, estimatedTime: 10,
        ingredients: ['60g rolled oats', '150g Greek yogurt', '180ml milk', '1 tbsp chia seeds', '20g walnuts', '80g mango'],
        instructions: ['Mix oats, yogurt, milk, and chia seeds in a jar.', 'Refrigerate overnight and top with walnuts and mango.'],
        tags: ['vegetarian', 'meal-prep']
      }),
      midMorningSnack: buildMeal({
        name: 'Roasted Chana & Buttermilk',
        description: 'Crunchy roasted chickpeas paired with spiced low-fat chaas.',
        calories: 270, protein: 16, carbs: 38, fat: 6, fiber: 8, estimatedTime: 5,
        ingredients: ['45g roasted chana', '250ml buttermilk', 'Roasted cumin & mint'],
        instructions: ['Season buttermilk with cumin and mint.', 'Serve chilled with roasted chana.'],
        tags: ['vegetarian', 'indian', 'hydrating']
      }),
      lunch: buildMeal({
        name: 'Soya Chunk Pulao & Cucumber Raita',
        description: 'Aromatic brown-rice pulao loaded with protein-dense soya chunks and peas.',
        calories: 690, protein: 42, carbs: 88, fat: 17, fiber: 12, estimatedTime: 30, difficulty: 'medium',
        ingredients: ['60g dry soya chunks', '1 cup brown rice', '1/2 cup green peas', '120g cucumber raita', 'Whole spices'],
        instructions: ['Rehydrate and squeeze soya chunks.', 'Cook with rice, peas, and whole garam masala.', 'Serve with cooling cucumber raita.'],
        tags: ['vegetarian', 'high-protein', 'indian']
      }),
      eveningSnack: buildMeal({
        name: 'Avocado & Hummus Whole-Wheat Wrap',
        description: 'Crisp veggie wrap spread with creamy hummus and sliced avocado.',
        calories: 390, protein: 12, carbs: 42, fat: 19, fiber: 9, estimatedTime: 10,
        ingredients: ['1 whole-wheat tortilla', '3 tbsp hummus', '1/3 avocado', 'Spinach & shredded carrot'],
        instructions: ['Spread hummus over tortilla.', 'Layer avocado and vegetables, roll tightly and slice.'],
        tags: ['vegetarian', 'vegan']
      }),
      dinner: buildMeal({
        name: 'Dal Tadka, 2 Multigrain Rotis & Grilled Paneer',
        description: 'Wholesome yellow lentil dal paired with herb-grilled paneer tikka and rotis.',
        calories: 660, protein: 35, carbs: 74, fat: 24, fiber: 11, estimatedTime: 30,
        ingredients: ['1 cup yellow dal tadka', '2 multigrain rotis', '120g grilled paneer tikka', 'Kachumber salad'],
        instructions: ['Temper boiled toor dal with garlic and cumin.', 'Grill marinated paneer cubes.', 'Serve with warm rotis and salad.'],
        tags: ['vegetarian', 'indian', 'high-protein']
      })
    },
    {
      day: '4',
      breakfast: buildMeal({
        name: 'Vegetable Upma & Boiled Paneer Cubes',
        description: 'Warm semolina breakfast packed with vegetables, peanuts, and light paneer.',
        calories: 500, protein: 22, carbs: 64, fat: 17, fiber: 7, estimatedTime: 20,
        ingredients: ['70g roasted rava', '80g paneer', 'Mixed vegetables', '1 tbsp peanuts', 'Mustard seeds & curry leaves'],
        instructions: ['Saute mustard seeds, curry leaves, peanuts, and vegetables.', 'Simmer rava in hot water until fluffy.', 'Top with warm sauteed paneer cubes.'],
        tags: ['vegetarian', 'indian']
      }),
      midMorningSnack: buildMeal({
        name: 'Protein Trail Mix & Orange',
        description: 'Balanced energy snack of pumpkin seeds, almonds, raisins, and fresh citrus.',
        calories: 310, protein: 10, carbs: 36, fat: 15, fiber: 5, estimatedTime: 5,
        ingredients: ['20g almonds', '15g pumpkin seeds', '15g raisins', '1 orange'],
        instructions: ['Combine nuts, seeds, and raisins.', 'Serve with a fresh orange.'],
        tags: ['vegetarian', 'portable']
      }),
      lunch: buildMeal({
        name: 'Chole Masala with Sweet Potato & Salad',
        description: 'Tangy chickpea curry served with roasted sweet potato wedges and fresh greens.',
        calories: 660, protein: 24, carbs: 98, fat: 19, fiber: 16, estimatedTime: 30, difficulty: 'medium',
        ingredients: ['1.5 cups cooked chole', '200g roasted sweet potato', '1 cup green salad', 'Amchur & ginger'],
        instructions: ['Cook chickpeas in spiced tomato gravy.', 'Pair with roasted sweet potato cubes and crunchy salad.'],
        tags: ['vegetarian', 'vegan', 'high-fiber']
      }),
      eveningSnack: buildMeal({
        name: 'Greek Yogurt Whey Parfait',
        description: 'Thick yogurt layered with crunchy granola and sliced banana.',
        calories: 380, protein: 28, carbs: 46, fat: 9, fiber: 5, estimatedTime: 5,
        ingredients: ['200g Greek yogurt', '1/2 scoop vanilla whey (optional)', '35g granola', '1/2 banana'],
        instructions: ['Whisk yogurt until silky smooth.', 'Layer with granola and sliced banana.'],
        tags: ['vegetarian', 'high-protein']
      }),
      dinner: buildMeal({
        name: 'Stuffed Bell Peppers with Lentils & Quinoa',
        description: 'Oven-baked bell peppers stuffed with herbed black lentils, quinoa, and mozzarella.',
        calories: 620, protein: 30, carbs: 68, fat: 24, fiber: 12, estimatedTime: 35, difficulty: 'medium',
        ingredients: ['2 bell peppers', '3/4 cup cooked quinoa', '3/4 cup cooked lentils', '40g mozzarella', 'Italian herbs'],
        instructions: ['Halve peppers and fill with seasoned quinoa-lentil mix.', 'Top with cheese and bake 20 minutes at 190C.'],
        tags: ['vegetarian', 'baked']
      })
    },
    {
      day: '5',
      breakfast: buildMeal({
        name: 'Besan Vegetable Pancakes & Curd',
        description: 'Savory chickpea-flour pancakes loaded with onion, spinach, and bell pepper.',
        calories: 490, protein: 24, carbs: 58, fat: 18, fiber: 10, estimatedTime: 15,
        ingredients: ['90g besan', '1/2 cup chopped veggies', '150g low-fat curd', 'Ajwain & turmeric'],
        instructions: ['Whisk besan with water, veggies, and spices.', 'Pan-cook golden pancakes and serve with curd.'],
        tags: ['vegetarian', 'indian', 'gluten-free']
      }),
      midMorningSnack: buildMeal({
        name: 'Cottage Cheese Toast & Cucumber',
        description: 'Whole-grain toast topped with whipped paneer spread and cracked pepper.',
        calories: 300, protein: 18, carbs: 30, fat: 12, fiber: 5, estimatedTime: 5,
        ingredients: ['2 slices whole-grain toast', '80g soft paneer', 'Cucumber slices', 'Herbs & pepper'],
        instructions: ['Spread seasoned paneer over toasted bread.', 'Top with cucumber slices and fresh herbs.'],
        tags: ['vegetarian', 'quick']
      }),
      lunch: buildMeal({
        name: 'Mediterranean Lentil & Halloumi Salad',
        description: 'Warm grilled halloumi over crisp greens, green lentils, olives, and lemon dressing.',
        calories: 680, protein: 32, carbs: 58, fat: 35, fiber: 12, estimatedTime: 20,
        ingredients: ['100g halloumi', '1 cup cooked lentils', '2 cups mixed greens', 'Olives & cucumber', 'Olive oil-lemon dressing'],
        instructions: ['Grill sliced halloumi 2 minutes per side.', 'Toss lentils, greens, and veggies with dressing and top with cheese.'],
        tags: ['vegetarian', 'high-protein']
      }),
      eveningSnack: buildMeal({
        name: 'Mango Lassi Protein Shake',
        description: 'Refreshing blended yogurt-mango drink lightly sweetened with cardamom.',
        calories: 350, protein: 20, carbs: 48, fat: 8, fiber: 4, estimatedTime: 5,
        ingredients: ['180g Greek yogurt', '120g fresh mango', '150ml milk', 'Pinch of cardamom'],
        instructions: ['Blend chilled ingredients until creamy and frothy.'],
        tags: ['vegetarian', 'indian']
      }),
      dinner: buildMeal({
        name: 'Vegetable Khichdi with Kadhi & Papad',
        description: 'Light, nutrient-dense moong-rice khichdi paired with spiced yogurt kadhi.',
        calories: 630, protein: 24, carbs: 94, fat: 17, fiber: 11, estimatedTime: 30,
        ingredients: ['1 cup moong dal', '3/4 cup rice', 'Mixed vegetables', '1 cup yogurt kadhi', '1 tsp ghee'],
        instructions: ['Pressure-cook dal, rice, and vegetables with turmeric.', 'Serve warm with tangy kadhi and a drizzle of ghee.'],
        tags: ['vegetarian', 'indian', 'comfort']
      })
    },
    {
      day: '6',
      breakfast: buildMeal({
        name: 'Avocado & Boiled Chickpea Sourdough',
        description: 'Smashed avocado and lemony chickpeas on crusty sourdough topped with hemp seeds.',
        calories: 520, protein: 19, carbs: 56, fat: 24, fiber: 12, estimatedTime: 10,
        ingredients: ['2 slices sourdough bread', '1/2 ripe avocado', '1/2 cup smashed chickpeas', '1 tbsp hemp seeds', 'Chili flakes'],
        instructions: ['Toast sourdough slices.', 'Spread mashed avocado and spiced chickpeas, finish with hemp seeds.'],
        tags: ['vegetarian', 'vegan']
      }),
      midMorningSnack: buildMeal({
        name: 'Dates, Almonds & Matcha Milk',
        description: 'Pre-weekend energy boost with iron-rich dates and warm almond milk.',
        calories: 290, protein: 9, carbs: 38, fat: 12, fiber: 5, estimatedTime: 5,
        ingredients: ['3 Medjool dates', '15g almonds', '200ml fortified almond milk', '1/2 tsp matcha'],
        instructions: ['Whisk matcha into warm milk and enjoy with dates and almonds.'],
        tags: ['vegetarian', 'vegan']
      }),
      lunch: buildMeal({
        name: 'Paneer Tikka Whole-Wheat Kathi Roll',
        description: 'Smoky tandoori paneer wrapped with crisp onions, mint sauce, and pickled cabbage.',
        calories: 700, protein: 34, carbs: 74, fat: 29, fiber: 10, estimatedTime: 25,
        ingredients: ['150g paneer tikka', '2 whole-wheat parathas', 'Mint-coriander chutney', 'Sliced onions & cabbage'],
        instructions: ['Roast marinated paneer cubes in pan or oven.', 'Wrap inside warm rotis with chutney and crisp veggies.'],
        tags: ['vegetarian', 'indian', 'high-protein']
      }),
      eveningSnack: buildMeal({
        name: 'Edamame Sea Salt Bowl',
        description: 'Steamed green edamame pods tossed with flaky sea salt and sesame.',
        calories: 290, protein: 24, carbs: 22, fat: 12, fiber: 9, estimatedTime: 8,
        ingredients: ['1.5 cups edamame pods', '1/2 tsp sesame oil', 'Sea salt'],
        instructions: ['Steam edamame for 5 minutes.', 'Toss with a touch of sesame oil and sea salt.'],
        tags: ['vegetarian', 'vegan', 'high-protein']
      }),
      dinner: buildMeal({
        name: 'Mushroom & Spinach Whole-Wheat Pasta',
        description: 'Garlic-herb whole-wheat penne tossed with sauteed mushrooms, spinach, and ricotta.',
        calories: 650, protein: 26, carbs: 84, fat: 22, fiber: 11, estimatedTime: 25,
        ingredients: ['95g whole-wheat penne', '150g mushrooms', '2 cups spinach', '80g ricotta', 'Olive oil & garlic'],
        instructions: ['Cook pasta al dente.', 'Saute garlic, mushrooms, and spinach.', 'Fold in pasta and creamy ricotta.'],
        tags: ['vegetarian', 'high-fiber']
      })
    },
    {
      day: '7',
      breakfast: buildMeal({
        name: 'Ragi Banana Pancakes with Peanut Butter',
        description: 'Wholesome finger-millet pancakes sweetened naturally with banana and topped with nut butter.',
        calories: 530, protein: 20, carbs: 72, fat: 19, fiber: 9, estimatedTime: 20,
        ingredients: ['80g ragi flour', '1 ripe banana', '180ml milk', '2 tbsp peanut butter', '1 tsp honey'],
        instructions: ['Blend ragi flour, banana, and milk into batter.', 'Cook fluffy pancakes and drizzle with peanut butter and honey.'],
        tags: ['vegetarian', 'indian']
      }),
      midMorningSnack: buildMeal({
        name: 'Seasonal Fruit Bowl & Flaxseeds',
        description: 'Hydrating mix of papaya, kiwi, and pomegranate dusted with ground flaxseed.',
        calories: 260, protein: 6, carbs: 50, fat: 6, fiber: 9, estimatedTime: 5,
        ingredients: ['150g papaya', '1 kiwi', '40g pomegranate', '1 tbsp ground flaxseed'],
        instructions: ['Cube fruit into a bowl and sprinkle with flaxseed.'],
        tags: ['vegetarian', 'vegan', 'hydrating']
      }),
      lunch: buildMeal({
        name: 'Dal Makhani (Light), Tandoori Roti & Salad',
        description: 'Slow-simmered black lentils made light with minimal butter, paired with whole-wheat roti.',
        calories: 700, protein: 28, carbs: 92, fat: 24, fiber: 14, estimatedTime: 40, difficulty: 'medium',
        ingredients: ['1.5 cups light dal makhani', '2 whole-wheat rotis', '1 tbsp low-fat cream', 'Fresh onion-cucumber salad'],
        instructions: ['Simmer black urad dal with tomato puree and spices.', 'Serve hot with warm rotis and salad.'],
        tags: ['vegetarian', 'indian']
      }),
      eveningSnack: buildMeal({
        name: 'Roasted Almonds & Dark Chocolate Squares',
        description: 'Balanced sweet-savory treat with antioxidants and healthy fats.',
        calories: 320, protein: 8, carbs: 26, fat: 22, fiber: 5, estimatedTime: 2,
        ingredients: ['25g roasted almonds', '30g 70% dark chocolate'],
        instructions: ['Enjoy almonds alongside dark chocolate squares.'],
        tags: ['vegetarian', 'treat']
      }),
      dinner: buildMeal({
        name: 'Thai Green Curry with Tofu & Jasmine Rice',
        description: 'Fragrant vegetable and tofu curry simmered in light coconut milk over steamed rice.',
        calories: 640, protein: 26, carbs: 74, fat: 27, fiber: 8, estimatedTime: 30, difficulty: 'medium',
        ingredients: ['160g firm tofu', '200ml light coconut milk', '2 tbsp green curry paste', 'Bell peppers & zucchini', '3/4 cup cooked rice'],
        instructions: ['Simmer curry paste with coconut milk and vegetables.', 'Add tofu cubes and cook 8 minutes.', 'Serve warm over steamed rice.'],
        tags: ['vegetarian', 'vegan']
      })
    }
  ];

  const weeklyPlan = days.map((day) => ({
    ...day,
    ...sumDayTotals(day)
  }));

  const targetProtein = Math.round(DEMO_PROFILE.healthProfile.weight * 1.8); // 130g
  const targetFat = Math.round((targetCalories * 0.25) / 9);
  const targetCarbs = Math.round((targetCalories * 0.52) / 4);

  return new DietPlan({
    userId,
    planName: 'Vegetarian Lean Muscle & Energy Plan',
    description: 'Balanced 7-day Indian & international vegetarian meal plan tailored for lean muscle building and sustainable weight management.',
    duration: 7,
    weeklyPlan,
    targetCalories,
    targetProtein,
    targetCarbs,
    targetFat,
    generatedBy: 'AI',
    isActive: true,
    adherenceScore: 84,
    feedback: [
      {
        date: new Date(Date.now() - 3 * 86400000),
        rating: 4,
        comment: 'Really enjoying the paneer bhurji and moong dal chilla breakfasts. Easy to meal prep!'
      },
      {
        date: new Date(Date.now() - 1 * 86400000),
        rating: 5,
        comment: 'High energy during evening workouts and great protein balance.'
      }
    ],
    shoppingList: [
      { item: 'Low-fat Paneer', quantity: '1 kg', category: 'Dairy & Protein', estimatedPrice: 420 },
      { item: 'Firm Tofu', quantity: '500 g', category: 'Protein', estimatedPrice: 210 },
      { item: 'Greek Yogurt', quantity: '1 kg', category: 'Dairy & Protein', estimatedPrice: 280 },
      { item: 'Soya Chunks', quantity: '250 g', category: 'Protein', estimatedPrice: 65 },
      { item: 'Yellow Moong Dal & Toor Dal', quantity: '1 kg', category: 'Lentils & Legumes', estimatedPrice: 165 },
      { item: 'Chickpeas & Kidney Beans', quantity: '1 kg', category: 'Lentils & Legumes', estimatedPrice: 180 },
      { item: 'Quinoa & Rolled Oats', quantity: '1 kg', category: 'Whole Grains', estimatedPrice: 340 },
      { item: 'Brown Rice & Multigrain Bread', quantity: '1 pack each', category: 'Whole Grains', estimatedPrice: 195 },
      { item: 'Fresh Spinach & Broccoli', quantity: '750 g', category: 'Produce', estimatedPrice: 150 },
      { item: 'Mixed Berries & Bananas', quantity: '1 pack + 1 dozen', category: 'Produce', estimatedPrice: 260 },
      { item: 'Almonds, Walnuts & Chia Seeds', quantity: '450 g', category: 'Nuts & Seeds', estimatedPrice: 480 },
      { item: 'Peanut Butter (Unsweetened)', quantity: '500 g', category: 'Pantry', estimatedPrice: 220 }
    ]
  });
}

function makeExercise(name, category, muscleGroups, equipment, duration, sets, reps, restTime, caloriesBurn, description) {
  return {
    name,
    description,
    category,
    muscleGroups,
    equipment,
    difficulty: 'intermediate',
    duration,
    sets,
    reps,
    restTime,
    caloriesBurn,
    instructions: [
      `Perform ${sets} sets of ${reps} with controlled tempo.`,
      `Rest ${restTime} seconds between sets.`,
      'Focus on full range of motion and steady breathing.'
    ],
    tips: ['Stop if you feel sharp joint pain; prioritize form over heavy weight.']
  };
}

function buildExercisePlans(userId) {
  const hybridSchedule = [
    {
      day: 'Monday',
      sessionName: 'Upper Body Push',
      description: 'Chest, shoulders, and triceps focused hypertrophy session.',
      totalDuration: 52,
      totalCaloriesBurn: 420,
      warmup: [
        makeExercise('Arm Circles & Band Pull-Aparts', 'flexibility', ['shoulders', 'upper back'], ['resistance band'], 6, 2, '15', 30, 30, 'Open the chest and lubricate shoulder joints.')
      ],
      exercises: [
        makeExercise('Dumbbell Bench Press', 'strength', ['chest', 'triceps', 'shoulders'], ['dumbbells', 'bench'], 12, 4, '8-10', 90, 110, 'Lower dumbbells slowly to chest level and drive up powerfully.'),
        makeExercise('Seated Overhead Press', 'strength', ['shoulders', 'triceps'], ['dumbbells'], 10, 3, '10-12', 75, 85, 'Press vertically without arching your lower back.'),
        makeExercise('Incline Push-Ups', 'strength', ['chest', 'core'], ['none'], 8, 3, '12-15', 60, 65, 'Keep a rigid plank line from head to heels.'),
        makeExercise('Cable or Band Tricep Pushdowns', 'strength', ['triceps'], ['resistance band'], 10, 3, '12-15', 60, 95, 'Lock elbows at your sides and extend fully.')
      ],
      cooldown: [
        makeExercise('Doorway Chest & Shoulder Stretch', 'flexibility', ['chest', 'shoulders'], ['none'], 6, 2, '30 seconds', 20, 35, 'Breathe deeply to lower your heart rate.')
      ]
    },
    {
      day: 'Tuesday',
      sessionName: 'Lower Body Strength',
      description: 'Quads, hamstrings, and glutes strength builder.',
      totalDuration: 56,
      totalCaloriesBurn: 480,
      warmup: [
        makeExercise('Dynamic Leg Swings & Bodyweight Squats', 'cardio', ['legs', 'hips'], ['none'], 7, 2, '12 each', 30, 40, 'Prime hips, knees, and ankles for loaded work.')
      ],
      exercises: [
        makeExercise('Goblet Squats', 'strength', ['quadriceps', 'glutes', 'core'], ['dumbbells'], 14, 4, '10-12', 90, 130, 'Keep chest tall and sit evenly between your knees.'),
        makeExercise('Romanian Deadlifts', 'strength', ['hamstrings', 'glutes'], ['dumbbells'], 12, 4, '10', 90, 125, 'Hinge hips backward with a flat spine until a deep hamstring stretch.'),
        makeExercise('Reverse Lunges', 'strength', ['quadriceps', 'glutes'], ['dumbbells'], 10, 3, '10 each leg', 75, 100, 'Step back gently and drive up through the front heel.'),
        makeExercise('Standing Calf Raises', 'strength', ['calves'], ['none'], 7, 3, '15-20', 45, 55, 'Pause 1 second at the top of each repetition.')
      ],
      cooldown: [
        makeExercise('Hamstring & Quad Static Stretch', 'flexibility', ['legs'], ['none'], 6, 2, '30 seconds', 20, 30, 'Hold each side steadily without bouncing.')
      ]
    },
    {
      day: 'Wednesday',
      sessionName: 'Active Recovery & Core',
      description: 'Low-impact cardio paired with core stability work.',
      totalDuration: 40,
      totalCaloriesBurn: 290,
      warmup: [
        makeExercise('Cat-Cow & Thoracic Rotations', 'flexibility', ['spine', 'core'], ['mat'], 6, 2, '10', 30, 25, 'Restore spinal mobility.')
      ],
      exercises: [
        makeExercise('Brisk Incline Walk', 'cardio', ['full body'], ['treadmill'], 20, 1, '20 min', 0, 160, 'Maintain a conversational aerobic pace.'),
        makeExercise('Forearm Plank', 'strength', ['core'], ['mat'], 5, 3, '45 seconds', 45, 45, 'Brace glutes and abs to keep hips neutral.'),
        makeExercise('Dead Bug', 'strength', ['core'], ['mat'], 5, 3, '10 each side', 45, 40, 'Press lower back gently into the floor throughout.')
      ],
      cooldown: [
        makeExercise('Child Pose & Hip Flexor Stretch', 'flexibility', ['back', 'hips'], ['mat'], 4, 2, '40 seconds', 15, 20, 'Decompress lower back and hips.')
      ]
    },
    {
      day: 'Thursday',
      sessionName: 'Upper Body Pull',
      description: 'Back thickness, posture, and biceps hypertrophy.',
      totalDuration: 52,
      totalCaloriesBurn: 430,
      warmup: [
        makeExercise('Scapular Pull-Ups & Shoulder Rolls', 'flexibility', ['back', 'shoulders'], ['pull-up bar'], 6, 2, '10', 30, 30, 'Activate lats and mid-back stabilizers.')
      ],
      exercises: [
        makeExercise('Single-Arm Dumbbell Rows', 'strength', ['back', 'biceps'], ['dumbbells', 'bench'], 12, 4, '10 each arm', 75, 115, 'Pull elbow toward hip and squeeze shoulder blade.'),
        makeExercise('Lat Pulldowns or Assisted Pull-Ups', 'strength', ['back', 'biceps'], ['gym machine'], 12, 3, '8-12', 90, 105, 'Lead the movement with your elbows.'),
        makeExercise('Face Pulls', 'strength', ['rear delts', 'upper back'], ['resistance band'], 9, 3, '15', 60, 75, 'Externally rotate shoulders at the finish.'),
        makeExercise('Hammer Curls', 'strength', ['biceps', 'forearms'], ['dumbbells'], 8, 3, '12', 60, 75, 'Keep elbows pinned and avoid swinging.')
      ],
      cooldown: [
        makeExercise('Lat & Bicep Wall Stretch', 'flexibility', ['back', 'arms'], ['none'], 5, 2, '30 seconds', 20, 30, 'Lengthen lats and front shoulders.')
      ]
    },
    {
      day: 'Friday',
      sessionName: 'Full-Body Conditioning & Legs',
      description: 'Athletic metabolic conditioning and unilateral strength.',
      totalDuration: 48,
      totalCaloriesBurn: 460,
      warmup: [
        makeExercise('Jumping Jacks & High Knees', 'cardio', ['full body'], ['none'], 6, 2, '45 seconds', 30, 45, 'Raise body temperature smoothly.')
      ],
      exercises: [
        makeExercise('Bulgarian Split Squats', 'strength', ['quadriceps', 'glutes'], ['dumbbells', 'bench'], 12, 3, '10 each leg', 90, 125, 'Control descent and keep front knee aligned.'),
        makeExercise('Kettlebell or Dumbbell Swings', 'cardio', ['glutes', 'hamstrings', 'core'], ['dumbbells'], 10, 4, '15', 60, 110, 'Explode through the hips; arms stay relaxed.'),
        makeExercise('Push-Up to Renegade Row', 'strength', ['chest', 'back', 'core'], ['dumbbells'], 10, 3, '10', 75, 100, 'Minimize hip rotation during each row.'),
        makeExercise('Mountain Climbers', 'cardio', ['core', 'shoulders'], ['mat'], 5, 3, '30 seconds', 45, 55, 'Keep shoulders stacked over wrists.')
      ],
      cooldown: [
        makeExercise('Pigeon Pose & Deep Breathing', 'flexibility', ['glutes', 'hips'], ['mat'], 5, 2, '45 seconds', 15, 25, 'Focus on slow 4-second exhales.')
      ]
    },
    {
      day: 'Saturday',
      sessionName: 'Mobility, Core & Easy Cardio',
      description: 'Weekend stamina walk plus athletic flexibility circuit.',
      totalDuration: 45,
      totalCaloriesBurn: 320,
      warmup: [
        makeExercise('World Greatest Stretch', 'flexibility', ['full body'], ['mat'], 8, 2, '6 each side', 20, 35, 'Open hips, hamstrings, and thoracic spine.')
      ],
      exercises: [
        makeExercise('Outdoor Jog or Cycling', 'cardio', ['legs', 'cardiovascular'], ['none'], 25, 1, '25 min', 0, 210, 'Steady aerobic zone for endurance and recovery.'),
        makeExercise('Hanging Knee Raises or Leg Raises', 'strength', ['core'], ['mat'], 7, 3, '12', 45, 50, 'Lift slowly without momentum.')
      ],
      cooldown: [
        makeExercise('Full-Body Yoga Flow', 'flexibility', ['full body'], ['mat'], 5, 1, '5 min', 0, 25, 'Relax shoulders, neck, and lower back.')
      ]
    },
    {
      day: 'Sunday',
      sessionName: 'Rest & Recovery Day',
      description: 'Light movement and restorative stretching to support muscle growth.',
      totalDuration: 20,
      totalCaloriesBurn: 95,
      warmup: [
        makeExercise('Easy Morning Walk', 'cardio', ['legs'], ['none'], 10, 1, '10 min', 0, 55, 'Relaxed pace outdoors for circulation.')
      ],
      exercises: [
        makeExercise('Gentle Foam Rolling', 'flexibility', ['legs', 'back'], ['foam roller'], 6, 1, '6 min', 0, 25, 'Roll tight areas slowly with relaxed breathing.')
      ],
      cooldown: [
        makeExercise('Seated Forward Fold & Box Breathing', 'flexibility', ['hamstrings', 'back'], ['mat'], 4, 2, '45 seconds', 15, 15, 'Reset your nervous system for the week ahead.')
      ]
    }
  ];

  const homeSchedule = [
    {
      day: 'Monday',
      sessionName: 'Bodyweight Push & Core',
      description: 'Zero-equipment home upper body workout.',
      totalDuration: 30,
      totalCaloriesBurn: 240,
      warmup: [makeExercise('Arm Circles', 'flexibility', ['shoulders'], ['none'], 4, 2, '15', 20, 20, 'Warm up joints.')],
      exercises: [
        makeExercise('Standard Push-Ups', 'strength', ['chest', 'triceps'], ['none'], 10, 4, '12-15', 60, 90, 'Full chest depth, elbows at 45 degrees.'),
        makeExercise('Pike Push-Ups', 'strength', ['shoulders', 'triceps'], ['none'], 8, 3, '8-10', 60, 65, 'Target shoulders in an inverted V.'),
        makeExercise('Hollow Body Hold', 'strength', ['core'], ['mat'], 4, 3, '30 seconds', 45, 45, 'Press lower back firmly into floor.')
      ],
      cooldown: [makeExercise('Chest & Wrist Stretch', 'flexibility', ['chest', 'arms'], ['none'], 4, 2, '30 seconds', 15, 20, 'Ease tension in wrists and chest.')]
    },
    {
      day: 'Wednesday',
      sessionName: 'Bodyweight Legs & Glutes',
      description: 'High-rep lower body burn right from your living room.',
      totalDuration: 32,
      totalCaloriesBurn: 270,
      warmup: [makeExercise('Hip Openers', 'flexibility', ['hips'], ['none'], 4, 2, '10 each', 20, 20, 'Loosen hips before squats.')],
      exercises: [
        makeExercise('Tempo Squats', 'strength', ['quadriceps', 'glutes'], ['none'], 10, 4, '15', 60, 95, '3 seconds down, pause, drive up.'),
        makeExercise('Walking Lunges', 'strength', ['quadriceps', 'glutes'], ['none'], 8, 3, '12 each leg', 60, 85, 'Keep torso tall with controlled steps.'),
        makeExercise('Single-Leg Glute Bridge', 'strength', ['glutes', 'hamstrings'], ['mat'], 6, 3, '12 each leg', 45, 50, 'Squeeze glutes hard at the top.')
      ],
      cooldown: [makeExercise('Quad & Hamstring Stretch', 'flexibility', ['legs'], ['none'], 4, 2, '30 seconds', 15, 20, 'Cool down gradually.')]
    },
    {
      day: 'Friday',
      sessionName: 'Home HIIT Express',
      description: 'Quick 25-minute fat-burn and stamina finisher.',
      totalDuration: 25,
      totalCaloriesBurn: 260,
      warmup: [makeExercise('March in Place & Arm Swings', 'cardio', ['full body'], ['none'], 3, 1, '3 min', 0, 25, 'Prepare cardiovascular system.')],
      exercises: [
        makeExercise('Burpees (Low-Impact Option)', 'cardio', ['full body'], ['none'], 8, 4, '10', 60, 100, 'Step or jump back smoothly.'),
        makeExercise('High Knees', 'cardio', ['legs', 'core'], ['none'], 5, 3, '40 seconds', 30, 65, 'Drive knees above hip height.'),
        makeExercise('Side Plank', 'strength', ['core'], ['mat'], 5, 3, '30s each side', 30, 45, 'Keep hips lifted in one straight line.')
      ],
      cooldown: [makeExercise('Standing Hamstring Stretch', 'flexibility', ['back', 'legs'], ['none'], 4, 2, '30 seconds', 15, 25, 'Lower heart rate slowly.')]
    }
  ];

  return [
    new ExercisePlan({
      userId,
      planName: 'Hybrid Lean Muscle & Strength',
      description: 'Balanced 4-week split combining gym/dumbbell strength sessions with active recovery and mobility.',
      planType: 'hybrid',
      duration: 4,
      weeklySchedule: hybridSchedule,
      targetGoal: 'muscle_gain',
      difficulty: 'intermediate',
      generatedBy: 'AI',
      isActive: true,
      adherenceScore: 86,
      progress: [
        { date: new Date(Date.now() - 6 * 86400000), completedExercises: 5, totalExercises: 5, feedback: 'Felt strong on goblet squats.', rating: 5 },
        { date: new Date(Date.now() - 4 * 86400000), completedExercises: 4, totalExercises: 4, feedback: 'Great back pump on rows.', rating: 4 },
        { date: new Date(Date.now() - 2 * 86400000), completedExercises: 4, totalExercises: 4, feedback: 'Added 2.5kg to overhead press.', rating: 5 },
        { date: new Date(), completedExercises: 4, totalExercises: 4, feedback: 'Upper body push complete!', rating: 5 }
      ]
    }),
    new ExercisePlan({
      userId,
      planName: 'Home Bodyweight Express',
      description: 'Equipment-free 3-day backup plan for busy weeks and travel days.',
      planType: 'home',
      duration: 4,
      weeklySchedule: homeSchedule,
      targetGoal: 'strength',
      difficulty: 'intermediate',
      generatedBy: 'AI',
      isActive: true,
      adherenceScore: 78,
      progress: [
        { date: new Date(Date.now() - 5 * 86400000), completedExercises: 3, totalExercises: 3, feedback: 'Great quick morning workout.', rating: 4 }
      ]
    })
  ];
}

function buildHealthRecords(userId) {
  const records = [];
  const moods = ['good', 'excellent', 'good', 'average', 'good', 'excellent', 'good'];
  const workoutNames = [
    { name: 'Upper Body Push', duration: 52, caloriesBurned: 420, intensity: 'high' },
    { name: 'Lower Body Strength', duration: 56, caloriesBurned: 480, intensity: 'high' },
    { name: 'Active Recovery & Core', duration: 40, caloriesBurned: 290, intensity: 'low' },
    { name: 'Upper Body Pull', duration: 52, caloriesBurned: 430, intensity: 'high' },
    { name: 'Full-Body Conditioning', duration: 48, caloriesBurned: 460, intensity: 'high' },
    { name: 'Mobility & Outdoor Jog', duration: 45, caloriesBurned: 320, intensity: 'moderate' },
    { name: 'Easy Morning Walk', duration: 25, caloriesBurned: 120, intensity: 'low' }
  ];

  // Generate 30 days of records (i = 29 is 29 days ago, i = 0 is today)
  for (let i = 29; i >= 0; i--) {
    const date = new Date();
    date.setHours(9, 0, 0, 0);
    date.setDate(date.getDate() - i);

    const isToday = i === 0;
    const progress = (29 - i) / 29; // 0 -> 1
    const wave = Math.sin(i * 0.7) * 0.18;
    const weight = isToday ? 72.0 : Number((73.4 - progress * 1.4 + wave).toFixed(1));
    const bodyFat = Number((18.6 - progress * 1.2 + wave * 0.2).toFixed(1));
    const muscleMass = Number((33.1 + progress * 0.7 - wave * 0.1).toFixed(1));

    const workout = workoutNames[i % workoutNames.length];
    const isRest = i % 7 === 6;

    const caloriesConsumed = isToday ? 2010 : 2380 + ((i * 97) % 360);
    const caloriesBurned = isToday ? 420 : (isRest ? 120 : workout.caloriesBurned + ((i * 23) % 60) - 25);
    const waterIntake = isToday ? 1750 : 2000 + ((i * 150) % 750);
    const sleepHours = Number((7.0 + ((i * 3) % 12) * 0.1).toFixed(1));

    const meals = isToday
      ? [
          { mealType: 'breakfast', name: 'Paneer Bhurji & Multigrain Toast', calories: 560, time: '08:30' },
          { mealType: 'snack', name: 'Greek Yogurt & Berry Crunch', calories: 320, time: '11:00' },
          { mealType: 'lunch', name: 'Chickpea & Quinoa Power Bowl', calories: 690, time: '13:30' },
          { mealType: 'snack', name: 'Peanut Butter Banana Smoothie', calories: 440, time: '17:00' }
        ]
      : [
          { mealType: 'breakfast', name: 'High-Protein Vegetarian Breakfast', calories: 530, time: '08:30' },
          { mealType: 'lunch', name: 'Balanced Dal, Quinoa & Paneer Bowl', calories: 700, time: '13:30' },
          { mealType: 'snack', name: 'Greek Yogurt & Nuts', calories: 380, time: '17:00' },
          { mealType: 'dinner', name: 'Palak Paneer / Tofu Stir-Fry', calories: Math.max(500, caloriesConsumed - 1610), time: '20:15' }
        ];

    records.push(new HealthRecord({
      userId,
      date,
      weight,
      bodyFat,
      muscleMass,
      waterIntake,
      caloriesConsumed,
      caloriesBurned,
      sleepHours,
      mood: moods[i % moods.length],
      energyLevel: isToday ? 8 : 6 + (i % 4),
      stressLevel: isToday ? 3 : 2 + (i % 4),
      meals,
      exercises: [
        isToday
          ? { name: 'Upper Body Push', duration: 52, caloriesBurned: 420, intensity: 'high' }
          : { name: workout.name, duration: workout.duration, caloriesBurned, intensity: workout.intensity }
      ],
      vitals: {
        bloodPressure: {
          systolic: 118 + (i % 5),
          diastolic: 76 + (i % 4)
        },
        heartRate: 61 + (i % 6),
        bloodSugar: 88 + (i % 7)
      },
      notes: isToday
        ? 'Great pump on upper body push! Ready for palak paneer dinner to hit daily protein.'
        : (isRest ? 'Rest day — focused on stretching and staying hydrated.' : 'Consistent training and hitting daily hydration targets.')
    }));
  }

  return records;
}

function buildReminders(userId) {
  const definitions = [
    {
      type: 'water',
      title: 'Morning Hydration',
      description: 'Drink 500ml water right after waking up.',
      time: '07:30',
      frequency: 'daily',
      days: []
    },
    {
      type: 'meal',
      title: 'High-Protein Breakfast',
      description: 'Paneer bhurji or moong dal chilla with toast.',
      time: '08:30',
      frequency: 'daily',
      days: []
    },
    {
      type: 'water',
      title: 'Midday Water Check',
      description: 'Aim to pass 1,250ml before evening workout.',
      time: '13:30',
      frequency: 'daily',
      days: []
    },
    {
      type: 'exercise',
      title: 'Evening Strength Workout',
      description: 'Follow today\'s scheduled session in Hybrid Lean Muscle plan.',
      time: '18:00',
      frequency: 'daily',
      days: []
    },
    {
      type: 'sleep',
      title: 'Wind Down & Recovery',
      description: 'Lights low and stretch for 7.5+ hours of recovery sleep.',
      time: '22:30',
      frequency: 'daily',
      days: []
    }
  ];

  return definitions.map((def) => new Reminder({
    userId,
    ...def,
    isActive: true,
    nextScheduled: calculateNextScheduled(def.time, def.days, def.frequency),
    preferences: { email: false, push: true } // Never send SMTP emails to demo accounts
  }));
}

function buildInitialChats(userId) {
  const now = Date.now();
  return [
    new Chat({
      userId,
      type: 'user',
      message: 'Hi! What should I eat for dinner tonight to hit my vegetarian protein goal?',
      timestamp: new Date(now - 2 * 60 * 1000)
    }),
    new Chat({
      userId,
      type: 'ai',
      message: 'For your lean muscle goal at 72 kg (vegetarian), aim for around 30–35g of protein at dinner:\n\n• **Palak Paneer (150g low-fat paneer) + 1 cup brown rice** (~34g protein, 640 kcal)\n• **Swap option:** 180g crispy tofu & broccoli stir-fry with whole-wheat noodles (~32g protein, 630 kcal)\n• Add a bowl of cucumber-mint salad for fiber and hydration.\n\nYou have ~600–650 kcal remaining today — either option fits smoothly!',
      timestamp: new Date(now - 90 * 1000)
    })
  ];
}

async function deleteUserChildData(userId) {
  await Promise.all([
    DietPlan.deleteMany({ userId }),
    ExercisePlan.deleteMany({ userId }),
    HealthRecord.deleteMany({ userId }),
    Reminder.deleteMany({ userId }),
    Chat.deleteMany({ userId })
  ]);
}

async function seedDemoData(user) {
  await deleteUserChildData(user._id);

  const dailyTarget = user.getDailyCalorieNeeds() || 2650;
  const dietPlan = buildDietPlan(user._id, dailyTarget);
  const exercisePlans = buildExercisePlans(user._id);
  const healthRecords = buildHealthRecords(user._id);
  const reminders = buildReminders(user._id);
  const chats = buildInitialChats(user._id);

  await Promise.all([
    dietPlan.save(),
    ExercisePlan.insertMany(exercisePlans),
    HealthRecord.insertMany(healthRecords),
    Reminder.insertMany(reminders),
    Chat.insertMany(chats)
  ]);
}

async function resetDemoUser(user) {
  user.name = DEMO_PROFILE.name;
  user.mobile = DEMO_PROFILE.mobile;
  user.healthProfile = { ...DEMO_PROFILE.healthProfile };
  user.markModified('healthProfile');
  user.preferences = {
    notifications: { ...DEMO_PROFILE.preferences.notifications },
    units: DEMO_PROFILE.preferences.units
  };
  user.demoExpiresAt = new Date(Date.now() + DEMO_SESSION_TTL_MS);
  user.lastLogin = new Date();
  await user.save();

  await seedDemoData(user);
  return user;
}

async function deleteDemoSession(userId) {
  const deleted = await User.findOneAndDelete({ _id: userId, isDemo: true });
  if (deleted) {
    await deleteUserChildData(deleted._id);
  }
  return Boolean(deleted);
}

async function cleanupExpiredDemoSessions() {
  const now = new Date();
  const expiredUsers = await User.find({
    isDemo: true,
    demoExpiresAt: { $lte: now }
  }).select('_id').lean();

  if (expiredUsers.length === 0) {
    return 0;
  }

  const ids = expiredUsers.map((u) => u._id);

  await Promise.all([
    DietPlan.deleteMany({ userId: { $in: ids } }),
    ExercisePlan.deleteMany({ userId: { $in: ids } }),
    HealthRecord.deleteMany({ userId: { $in: ids } }),
    Reminder.deleteMany({ userId: { $in: ids } }),
    Chat.deleteMany({ userId: { $in: ids } }),
    User.deleteMany({ _id: { $in: ids }, isDemo: true })
  ]);

  console.log(`🧹 Cleaned up ${ids.length} expired demo session(s)`);
  return ids.length;
}

module.exports = {
  DEMO_PROFILE,
  DEMO_SESSION_TTL_MS,
  seedDemoData,
  resetDemoUser,
  deleteDemoSession,
  cleanupExpiredDemoSessions
};
