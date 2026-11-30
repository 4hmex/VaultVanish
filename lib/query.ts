type QueryResult<T>={data:T|null;error:{message:string}|null};

export async function fetchAllPages<T>(
  createPage:(from:number,to:number)=>PromiseLike<QueryResult<T[]>>,
  pageSize=500,
):Promise<{data:T[];error:{message:string}|null}>{
  const rows:T[]=[];
  for(let from=0;;from+=pageSize){
    const {data,error}=await createPage(from,from+pageSize-1);
    if(error)return {data:rows,error};
    const batch=data??[];rows.push(...batch);
    if(batch.length<pageSize)break;
  }
  return {data:rows,error:null};
}
