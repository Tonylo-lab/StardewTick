/** 窗口底部的季节地面，以及一只在上面散步的小鸡 */
export function Ground({ chicken }: { chicken: boolean }) {
  return (
    <div className="ground" aria-hidden>
      {chicken && (
        <div className="chicken-track">
          <div className="chicken" />
        </div>
      )}
    </div>
  );
}
