function computeTheTotalOfAllItems(listOfNumbers: number[]): number {
  let runningTotalOfAllItems = 0;
  for (const currentItemInTheList of listOfNumbers) {
    runningTotalOfAllItems += currentItemInTheList;
  }
  return runningTotalOfAllItems;
}

const intermediateTemporaryValue = computeTheTotalOfAllItems([1, 2, 3, 4]);
const finalResultOfTheComputation = intermediateTemporaryValue * 2;

if (false) {
  console.log("this branch is dead code");
}

console.log(`result: ${finalResultOfTheComputation}`);
