import assert from "node:assert/strict";
import test from "node:test";
import { categoryStats,dailySeries,predictionData,sumPaise,type ExpenseRow } from "@/lib/calculations";
import { currency,paiseValue } from "@/lib/format";

const row=(date:string,amount:number,category="food"):ExpenseRow=>({id:`${date}-${amount}-${category}`,title:"Transaction",amount_paise:amount,transaction_date:date,transaction_time:"12:00",category_id:category,payment_method:"UPI",categories:{name:category,color:"#70ddb6"}});

test("currency entry stays integer paise and Indian formatting groups correctly",()=>{
  assert.equal(paiseValue("250.50"),25050);
  assert.equal(paiseValue("0.01"),1);
  assert.equal(paiseValue("1.001"),null);
  assert.equal(currency(10000000),"₹1,00,000");
});

test("daily series includes zero-spending calendar dates in order",()=>{
  const series=dailySeries([row("2026-11-25",25000),row("2026-11-27",50000),row("2026-11-27",12500),row("2026-11-28",10000)],"2026-11-25","2026-11-29");
  assert.deepEqual(series,[
    {date:"2026-11-25",amount_paise:25000},
    {date:"2026-11-26",amount_paise:0},
    {date:"2026-11-27",amount_paise:62500},
    {date:"2026-11-28",amount_paise:10000},
    {date:"2026-11-29",amount_paise:0},
  ]);
});

test("category metrics use the full calendar-day denominator",()=>{
  const stats=categoryStats([row("2026-11-01",10000,"Food"),row("2026-11-02",30000,"Food"),row("2026-11-02",10000,"Travel")],10);
  const food=stats.find(item=>item.name==="Food");
  assert.equal(food?.total,40000);
  assert.equal(food?.averageDaily,4000);
  assert.equal(food?.averageTransaction,20000);
  assert.equal(food?.max,30000);
  assert.equal(food?.count,2);
  assert.equal(food?.share,80);
});

test("prediction remains unavailable with insufficient history and includes zeros once available",()=>{
  const current=[row("2026-11-10",10000)];
  const insufficient=[row("2026-11-01",5000),row("2026-11-02",5000),row("2026-11-03",5000),row("2026-11-04",5000)];
  assert.equal(predictionData(current,insufficient,"2026-11-10").projectedMonth,null);
  const history=[...insufficient,row("2026-11-05",10000)];
  const result=predictionData(current,history,"2026-11-10");
  assert.equal(result.historicalAverage,1000);
  assert.equal(result.actualMonthToDate,10000);
  assert.equal(result.remainingDays,20);
  assert.equal(result.projectedMonth,30000);
  assert.equal(sumPaise(current),10000);
});
