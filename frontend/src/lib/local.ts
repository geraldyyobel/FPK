export function createClient() {
  return async (action:string, params:object={})=>{
    const response=await fetch("/api/local",{method:"POST",headers:{"Content-Type":"application/json","X-FPK":"local"},body:JSON.stringify({action,...params})});
    if(response.status===401 && action!=="login") window.location.replace("/login/");
    const result=await response.json();
    if(!response.ok) throw new Error(result.error || "Gagal mengakses database lokal.");
    return result;
  };
}
