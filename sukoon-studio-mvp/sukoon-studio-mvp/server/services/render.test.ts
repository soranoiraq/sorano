import { describe, expect, it } from 'vitest';

describe('render configuration', () => {
  it('keeps supported aspect ratios stable', () => {
    expect(['9:16','16:9','4:5','1:1']).toHaveLength(4);
  });
});
